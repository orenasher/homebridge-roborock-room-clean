"use strict";

// Cleans started outside Apple Home (Roborock app, schedule) and the language setting.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const cloud = require("../lib/cloud");
const { cleaningSegments, decodeMapAnswer, mapAnswerId } = require("../lib/map");
const { LOCAL_KEY, DUID, RRIOT, fakeMap, mapAnswer, startFakeBroker, fakeHomebridge } = require("./helpers");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const HOME = {
  devices: [{ duid: DUID, name: "S8", localKey: LOCAL_KEY, pv: "1.0", productId: "p" }],
  products: [{ id: "p", category: "robot.vacuum.cleaner" }],
  rooms: [{ id: 111, name: "סלון" }, { id: 222, name: "מטבח" }],
};

/** A routine as the Roborock cloud lists it. */
function scene(id, name, method, params) {
  return { id, name, enabled: true, param: JSON.stringify({ triggers: [], action: { type: "S", items: [{ id: 1, type: "CMD", param: JSON.stringify({ id: 1, method, params }) }] } }) };
}

async function startPlatform(config, robot, routines = [], keepDir = null) {
  const robotLog = [];
  const broker = await startFakeBroker(robotLog, robot);
  // `keepDir`: start again with what an earlier start kept on disk.
  const storage = keepDir ? path.dirname(keepDir) : fs.mkdtempSync(path.join(os.tmpdir(), "rrc-"));
  const dir = path.join(storage, "roborock-room-clean");
  if (!keepDir) fs.mkdirSync(dir);
  const rriot = { ...RRIOT, r: { ...RRIOT.r, m: `tcp://127.0.0.1:${broker.address().port}` } };
  fs.writeFileSync(path.join(dir, "auth.json"), JSON.stringify({ email: "a@b.c", baseUrl: "https://x", userData: { token: "t", rriot } }));
  cloud.getHomeData = async () => HOME;
  cloud.getRoutines = async () => routines;
  const api = fakeHomebridge(storage);
  require("../index.js")(api);
  const logs = [];
  const log = Object.assign((...a) => logs.push(a.join(" ")), {
    info: (m) => logs.push(m), warn: (m) => logs.push(m), error: (m) => logs.push("ERR " + m), debug: (m) => logs.push("DBG " + m),
  });
  const platform = new api.Platform(log, config, api);
  platform.externalWaits = [0, 300, 300];
  platform.dockRetryMs = 150;
  await platform.start();
  const byName = (name) => [...platform.programs.values()].find((p) => p.name === name);
  const stop = () => {
    api.emit("shutdown");
    broker.close();
  };
  return { platform, api, robotLog, logs, byName, stop };
}


// ---------- several maps (floors) ----------

const FLOORS = () => ({
  mapFlag: 0,
  maps: {
    0: { name: "Ground", rooms: [[16, "111", 14], [17, "222", 14]] },
    1: { name: "Upstairs", rooms: [[16, "333", 14], [18, "444", 14]] },
  },
});
HOME.rooms.push({ id: 333, name: "חדר שינה" }, { id: 444, name: "סלון" });

test("several maps: the rooms of each map are kept when Homebridge starts on another floor", async () => {
  const robot = FLOORS();
  // First start on the ground floor.
  const one = await startPlatform({}, robot);
  const ground = one.api.registered.map((a) => a.displayName).sort();
  const dir = path.join(one.api.user.storagePath(), "roborock-room-clean");
  one.stop();
  // Then on the first floor: the ground-floor rooms stay, and the first-floor rooms come in.
  robot.mapFlag = 1;
  const two = await startPlatform({}, robot, [], dir);
  try {
    const names = [...two.platform.programs.values()].map((p) => `${p.name}@${p.map}`).sort();
    assert.ok(two.logs.every((l) => !/Removed \d+ old accessory/.test(l)), two.logs.join("\n"));
    for (const n of ground) if (/סלון|מטבח/.test(n)) assert.ok(two.platform.accessories.has(one.api.registered.find((a) => a.displayName === n).UUID), n);
    // A name used on both floors gets the floor's name; each fan keeps its own map.
    assert.ok(names.some((n) => /סלון \(Ground\)@0/.test(n)) && names.some((n) => /סלון \(Upstairs\)@1/.test(n)), names.join(", "));
    assert.ok(names.some((n) => /מטבח@0/.test(n)) && names.some((n) => /חדר שינה@1/.test(n)), names.join(", "));
    const saved = JSON.parse(fs.readFileSync(path.join(dir, "rooms-" + DUID + ".json"), "utf8"));
    assert.equal(saved.version, 2);
    assert.deepEqual(Object.keys(saved.maps).sort(), ["0", "1"]);
  } finally {
    two.stop();
  }
});

test("several maps: a room of another floor loads its map first, so the right room is cleaned", async () => {
  const robot = FLOORS();
  // Both floors seen once: a start upstairs, then one on the ground floor.
  robot.mapFlag = 1;
  const first = await startPlatform({}, robot);
  const dir = path.join(first.api.user.storagePath(), "roborock-room-clean");
  first.stop();
  robot.mapFlag = 0;
  const t = await startPlatform({}, robot, [], dir);
  try {
    t.platform.mapWaitMs = 50;
    // Room 16 is on both floors: the ground-floor one is wanted while the robot has the first floor loaded.
    robot.mapFlag = 1;
    const kitchen = [...t.platform.programs.values()].find((p) => p.map === 0 && p.segments[0] === 16);
    assert.ok(kitchen, [...t.platform.programs.values()].map((p) => p.name).join(", "));
    await t.platform.startProgram(kitchen);
    const methods = t.robotLog.map((r) => r.method);
    const load = methods.lastIndexOf("load_multi_map");
    const clean = methods.lastIndexOf("app_segment_clean");
    assert.ok(load >= 0 && clean > load, methods.join(", "));
    assert.deepEqual(t.robotLog[load].params, [0]);
    assert.equal(robot.mapFlag, 0);
    assert.ok(t.logs.some((l) => /loading map 0/.test(l)), t.logs.join("\n"));
    // Same floor: no map is loaded.
    const before = t.robotLog.filter((r) => r.method === "load_multi_map").length;
    await t.platform.stopProgram(kitchen);
    await t.platform.startProgram(kitchen);
    assert.equal(t.robotLog.filter((r) => r.method === "load_multi_map").length, before);
  } finally {
    t.stop();
  }
});

test("one map: nothing changes (same accessories, no map loading)", async () => {
  const robot = {};
  const t = await startPlatform({}, robot);
  try {
    const p = [...t.platform.programs.values()][0];
    assert.equal(p.map, null);
    await t.platform.startProgram(p);
    assert.ok(!t.robotLog.some((r) => r.method === "load_multi_map"));
    assert.equal(p.uuid, t.api.hap.uuid.generate(`homebridge-roborock-room-clean:${DUID}:room:${p.segments[0]}`));
  } finally {
    t.stop();
  }
});

test("rooms file: the settings page reads both the old list and the per-map file", () => {
  const { roomList } = require("../lib/rooms");
  const old = [{ segmentId: 16, name: "סלון" }];
  assert.deepEqual(roomList(old), old);
  const saved = { version: 2, primary: 0, current: 1, maps: { 0: { name: "Ground", rooms: old }, 1: { name: "Up", rooms: [{ segmentId: 18, name: "חדר שינה" }] } }, pending: [{ segmentId: 20, name: "x" }] };
  assert.deepEqual(roomList(saved).map((r) => r.segmentId), [16, 18, 20]);
  assert.deepEqual(roomList(saved, true).map((r) => r.segmentId), [18], "the loaded map only, for the map picture");
  assert.deepEqual(roomList(null), []);
  assert.deepEqual(roomList({ junk: 1 }), []);
});

test("first start after the update on another floor: the old rooms are kept, not cleaned until their map is clear", async () => {
  const robot = FLOORS();
  // 1.21 saved the ground-floor rooms as a plain list; now the robot has the first floor loaded.
  const storage = fs.mkdtempSync(path.join(os.tmpdir(), "rrc-"));
  const dir = path.join(storage, "roborock-room-clean");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, `rooms-${DUID}.json`), JSON.stringify([{ segmentId: 16, name: "סלון" }, { segmentId: 17, name: "מטבח" }]));
  robot.mapFlag = 1;
  const one = await startPlatform({}, robot, [], dir);
  let legacy;
  try {
    const uuid = (key) => one.api.hap.uuid.generate(`homebridge-roborock-room-clean:${DUID}:${key}`);
    legacy = uuid("room:16");
    // The old accessories are still there, and an old switch does not clean a room of this floor.
    const old = [...one.platform.programs.values()].find((p) => p.uuid === legacy);
    assert.ok(old && old.pendingMap, [...one.platform.programs.values()].map((p) => p.name).join(", "));
    assert.ok(one.platform.programs.has(uuid("room:17")) || [...one.platform.programs.values()].some((p) => p.uuid === uuid("room:17")));
    await one.platform.startProgram(old);
    assert.ok(!one.robotLog.some((r) => r.method === "app_segment_clean"), "not cleaned while its map is not known");
    assert.ok(one.logs.some((l) => /map of its room\(s\) is not known yet/.test(l)), one.logs.join("\n"));
    // This floor's rooms get accessories of their own.
    assert.ok([...one.platform.programs.values()].some((p) => p.map === 1 && p.segments[0] === 16 && p.uuid !== legacy));
  } finally {
    one.stop();
  }
  // Next start on the ground floor: the old rooms are recognised as this map's, with the same accessories.
  robot.mapFlag = 0;
  const two = await startPlatform({}, robot, [], dir);
  try {
    const old = [...two.platform.programs.values()].find((p) => p.uuid === legacy);
    assert.ok(old && !old.pendingMap && old.map === 0, JSON.stringify(old && { map: old.map, pending: old.pendingMap }));
    const saved = JSON.parse(fs.readFileSync(path.join(dir, `rooms-${DUID}.json`), "utf8"));
    assert.equal(saved.pending, undefined);
    assert.equal(saved.primary, 0);
  } finally {
    two.stop();
  }
});

test("a room of another floor turned off while its map loads is not started", async () => {
  const robot = FLOORS();
  robot.mapFlag = 1;
  const first = await startPlatform({}, robot);
  const dir = path.join(first.api.user.storagePath(), "roborock-room-clean");
  first.stop();
  robot.mapFlag = 0;
  const t = await startPlatform({}, robot, [], dir);
  try {
    t.platform.mapWaitMs = 300;
    robot.mapFlag = 1;
    const room = [...t.platform.programs.values()].find((p) => p.map === 0 && p.segments[0] === 17);
    const running = t.platform.startProgram(room);
    await new Promise((r) => setTimeout(r, 100));
    await t.platform.stopProgram(room);
    await running;
    assert.ok(!t.robotLog.some((r) => r.method === "app_segment_clean"), t.robotLog.map((r) => r.method).join(", "));
    assert.ok(t.logs.some((l) => /turned off while its map was loading/.test(l)), t.logs.join("\n"));
  } finally {
    t.stop();
  }
});

test("several maps, and the robot does not say which one is loaded: nothing is saved, and nothing is cleaned", async () => {
  const robot = FLOORS();
  robot.mapFlag = 1;
  const first = await startPlatform({}, robot);
  const dir = path.join(first.api.user.storagePath(), "roborock-room-clean");
  first.stop();
  robot.mapFlag = 0;
  const file = path.join(dir, `rooms-${DUID}.json`);
  const before = fs.readFileSync(file, "utf8");
  robot.hideMap = true;
  const t = await startPlatform({}, robot, [], dir);
  try {
    assert.equal(fs.readFileSync(file, "utf8"), before, "nothing saved");
    assert.ok(t.logs.some((l) => /does not say which one is loaded/.test(l)), t.logs.join("\n"));
    const room = [...t.platform.programs.values()].find((p) => p.map === 1);
    assert.ok(room, [...t.platform.programs.values()].map((p) => `${p.name}@${p.map}`).join(", "));
    await t.platform.startProgram(room);
    assert.ok(!t.robotLog.some((r) => r.method === "app_segment_clean" || r.method === "load_multi_map"), t.robotLog.map((r) => r.method).join(", "));
    assert.ok(t.logs.some((l) => /does not say which map \(floor\) it has loaded/.test(l)), t.logs.join("\n"));
  } finally {
    t.stop();
  }
});
