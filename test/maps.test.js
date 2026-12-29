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
