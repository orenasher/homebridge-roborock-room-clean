"use strict";

/**
 * Extras for each robot, each turned on by its own setting:
 * - maintenance: the wear of the main brush, side brush, filter and sensors, shown on the
 *   spot clean fan (filter life, reset after a replacement) and as a contact sensor that
 *   opens when one of them is due;
 * - error sensor: a contact sensor that opens while the robot is stuck or in error;
 * - stuck sensor / dock sensor: contact sensors that open only while the robot is stuck,
 *   or cannot find or reach its dock;
 * - clean not finished: a contact sensor that opens when a clean ends before it was finished
 *   (a room it could not reach, an error), and closes when the next clean starts;
 * - Do Not Disturb: a switch for the robot's quiet hours;
 * - volume: the robot's voice volume as a light's brightness;
 * - spot clean: a fan that cleans around the robot, its slider the suction.
 */

// Lifetimes in seconds, as in the Roborock app.
const CONSUMABLES = [
  { key: "main_brush_work_time", life: 300 * 3600, en: "Main brush", he: "מברשת ראשית" },
  { key: "side_brush_work_time", life: 200 * 3600, en: "Side brush", he: "מברשת צד" },
  { key: "filter_work_time", life: 150 * 3600, en: "Filter", he: "פילטר" },
  { key: "sensor_dirty_time", life: 30 * 3600, en: "Sensors", he: "חיישנים" },
];

// What the robot's error codes mean (for the log).
const { roomAt } = require("./rrmap");
const { mapOf } = require("./robot");
const ERRORS = {
  1: "LiDAR sensor blocked", 2: "bumper stuck", 3: "wheels lifted", 4: "cliff sensor error", 5: "main brush jammed",
  6: "side brush jammed", 7: "wheels jammed", 8: "robot trapped", 9: "dustbin missing", 10: "filter wet or blocked",
  11: "magnetic strip detected", 12: "battery low", 13: "charging problem", 14: "battery error", 15: "wall sensor dirty",
  16: "robot tilted", 17: "side brush error", 18: "fan error", 21: "vertical bumper pressed", 22: "dock locator error",
  23: "could not return to the dock", 24: "no-go zone or invisible wall detected", 26: "wall sensor error",
  27: "lifting mechanism jammed", 28: "robot on carpet", 29: "filter blocked", 30: "invisible wall detected",
  31: "cannot cross the carpet", 32: "internal error", 34: "clean water tank empty", 35: "dirty water tank full",
  36: "dirty water tank missing", 38: "clean water tank missing", 39: "mop pad missing",
};

const TEXT = {
  en: {
    maintenance: (r) => `${r} Maintenance`,
    error: (r) => `${r} Error`,
    dnd: (r) => `${r} Do Not Disturb`,
    volume: (r) => `${r} Volume`,
    spot: (r) => `${r} Spot Clean`,
    stuck: (r) => `${r} Stuck`,
    dock: (r) => `${r} Dock Not Found`,
    incomplete: (r) => `${r} Clean Not Finished`,
    home: (r) => `${r} Go To Dock`,
    finished: (r) => `${r} Clean Finished`,
    stuckIn: (r, room) => `${r} Stuck in ${room}`,
  },
  he: {
    maintenance: (r) => `תחזוקת ${r}`,
    error: (r) => `תקלה ב-${r}`,
    dnd: (r) => `נא לא להפריע ${r}`,
    volume: (r) => `עוצמת ${r}`,
    spot: (r) => `ניקוי נקודתי ${r}`,
    stuck: (r) => `${r} תקוע`,
    dock: (r) => `${r} לא מוצא עגינה`,
    incomplete: (r) => `ניקוי לא הושלם ${r}`,
    home: (r) => `${r} חזור לעגינה`,
    finished: (r) => `${r} סיים לנקות`,
    stuckIn: (r, room) => `${r} תקוע ב${room}`,
  },
};

const ERROR_STATES = new Set([9, 12]);
// Errors that mean the robot is stuck where it is.
const STUCK_ERRORS = new Set([2, 3, 4, 5, 6, 7, 8, 16, 21, 27, 31]);
// Errors that mean the robot cannot find or reach its dock.
const DOCK_ERRORS = new Set([22, 23]);
// States in which the robot is cleaning.
const CLEANING_STATES = new Set([5, 7, 11, 16, 17, 18]);
// States of a clean that the robot was told to stop (idle, paused, sleeping).
const HALTED_STATES = new Set([2, 3, 10]);
// States at or on the way to the dock.
const HOMEWARD_STATES = new Set([6, 8, 15, 26, 100]);
// On the dock (charging, charged, emptying the bin, washing the mop) or already on its way there.
const DOCKED_STATES = new Set([8, 100, 22, 23]);
const GOING_HOME_STATES = new Set([6, 15, 26]);
// Where a robot that gave up on the way home ends: sleeping, idle, in error.
const GAVE_UP_STATES = new Set([2, 3, 9, 12]);
const CONSUMABLES_EVERY_MS = 60 * 60 * 1000;
const SETTINGS_EVERY_MS = 10 * 60 * 1000;

class RobotExtras {
  /**
   * platform: the plugin (api, log, config, accessory helpers)
   * robot, channel: the robot and its connection
   */
  constructor(platform, robot, channel, multiRobot, rooms = []) {
    this.platform = platform;
    this.api = platform.api;
    this.log = platform.log;
    this.config = platform.config;
    this.robot = robot;
    this.channel = channel;
    this.multiRobot = multiRobot;
    this.rooms = rooms; // [{ segmentId, name }]
    this.roomSensors = new Map(); // segment id -> "stuck in this room" sensor
    this.lastRoom = null; // the room the robot was last seen in while cleaning
    this.locating = 0;
    this.lang = this.config.language === "he" ? "he" : "en";
    this.text = TEXT[this.lang];
    this.timers = [];
    this.stopped = false;
    this.wear = null; // { key: seconds worked }
    this.errorShown = null;
    this.spot = null;
    this.maintenance = null;
    this.errorSensor = null;
    this.codeSensors = []; // stuck and dock sensors
    this.code = 0; // the robot's error now (0: none, -1: an error without a code)
    this.incomplete = null;
    this.finished = null; // "clean finished": opens for a moment when a clean ends on its own
    this.finishedOpenMs = 60000;
    this.clean = null; // the clean going on: { startedAt, halted }
    this.recordWait = [15000, 30000]; // before reading the clean record, and between tries
    this.dnd = null;
    this.volume = null;
    this.home = null;
    this.headingHome = false; // on its way to the dock
    this.dockLost = false; // stopped short on the way to the dock
    this.homeCheckMs = 10000; // after sending the robot home: when to look that it set off
    this.last = null; // the robot's last status
  }

  /** Make the accessories asked for. Returns the uuids made. */
  setup() {
    const made = [];
    const c = this.config;
    if (c.spotClean === true) made.push(this.setupSpot());
    if (c.maintenance === true) made.push(this.setupMaintenance());
    if (c.errorSensor === true) made.push(this.setupError());
    if (c.stuckSensor === true) made.push(this.setupCodeSensor("stuck", STUCK_ERRORS));
    if (c.dockSensor === true) made.push(this.setupCodeSensor("dock", DOCK_ERRORS));
    if (c.incompleteSensor === true) made.push(this.setupIncomplete());
    if (c.finishedSensor === true) made.push(this.setupFinished());
    if (c.dndSwitch === true) made.push(this.setupDnd());
    if (c.volumeSlider === true) made.push(this.setupVolume());
    if (c.homeSwitch === true) made.push(this.setupHome());
    if (c.stuckRoomSensors === true) for (const room of this.rooms) made.push(this.setupStuckIn(room));
    if (this.maintenance) this.every(CONSUMABLES_EVERY_MS, () => this.readConsumables(), 3000);
    if (this.dnd || this.volume) this.every(SETTINGS_EVERY_MS, () => this.readSettings(), 4000);
    return made;
  }

  every(ms, fn, first) {
    const run = async () => {
      if (this.stopped) return;
      try {
        await fn();
      } catch (err) {
        this.log.debug(`${this.robot.name}: ${err.message}`);
      }
      if (this.stopped) return;
      const t = setTimeout(run, ms);
      t.unref?.();
      this.timers.push(t);
    };
    const t = setTimeout(run, first);
    t.unref?.();
    this.timers.push(t);
  }

  stop() {
    this.stopped = true;
    for (const t of this.timers) clearTimeout(t);
  }

  /** The name: the one typed in the settings, or the plugin's own in the chosen language. */
  nameOf(kind) {
    const own = String(this.config[`${kind}Name`] || "").trim();
    const base = own || this.text[kind](this.robot.name);
    return this.multiRobot && own ? `${base} (${this.robot.name})` : base;
  }

  accessory(kind, name) {
    const { Service, Characteristic } = this.api.hap;
    const uuid = this.api.hap.uuid.generate(`${this.platform.pluginName}:${this.robot.duid}:${kind}`);
    let accessory = this.platform.accessories.get(uuid);
    const nameChanged = !accessory || accessory.context.name !== name;
    if (!accessory) {
      accessory = new this.api.platformAccessory(name, uuid);
      this.api.registerPlatformAccessories(this.platform.pluginName, this.platform.platformName, [accessory]);
      this.platform.accessories.set(uuid, accessory);
      this.log.info(`Added "${name}".`);
    }
    accessory.context.name = name;
    accessory
      .getService(Service.AccessoryInformation)
      .setCharacteristic(Characteristic.Manufacturer, "Roborock")
      .setCharacteristic(Characteristic.Model, this.robot.name || "Robot vacuum")
      .setCharacteristic(Characteristic.SerialNumber, `${this.robot.sn || this.robot.duid}-${kind}`);
    return { uuid, accessory, nameChanged };
  }

  service(accessory, type, name, subtype, nameChanged) {
    const { Characteristic } = this.api.hap;
    const service = (subtype ? accessory.getServiceById(type, subtype) : accessory.getService(type)) || accessory.addService(type, name, subtype);
    service.setCharacteristic(Characteristic.Name, name);
    if (Characteristic.ConfiguredName && nameChanged) {
      if (!service.testCharacteristic(Characteristic.ConfiguredName)) service.addOptionalCharacteristic(Characteristic.ConfiguredName);
      service.setCharacteristic(Characteristic.ConfiguredName, name);
    }
    return service;
  }

  // ---------- spot clean (a fan: on cleans around the robot, the slider is the suction)

  setupSpot() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("spot");
    const { uuid, accessory, nameChanged } = this.accessory("spot", name);
    const fan = this.service(accessory, Service.Fanv2, name, undefined, nameChanged);
    const p = this.platform;
    const levels = p.levels();
    if (!levels.includes(accessory.context.level)) accessory.context.level = p.config.suction && levels.includes(p.config.suction) ? p.config.suction : "max";
    const spot = { accessory, fan, running: false, startedAt: 0 };
    this.spot = spot;
    const active = fan.getCharacteristic(Characteristic.Active);
    const speed = fan.getCharacteristic(Characteristic.RotationSpeed).setProps({ minValue: 0, maxValue: 100, minStep: p.speedStep() });
    active.onGet(() => (spot.running ? 1 : 0));
    speed.onGet(() => p.levelToSpeed(accessory.context.level));
    speed.onSet(async (value) => {
      const v = Number(value);
      if (v <= 0) return; // Home sends 0 together with "off"
      const level = p.speedToLevel(v);
      if (level === accessory.context.level) return;
      accessory.context.level = level;
      this.log.info(`${name}: suction ${level}.`);
      if (spot.running) {
        try {
          await this.channel.send("set_custom_mode", [p.suctionCodes[level]]);
        } catch (err) {
          this.log.warn(`${name}: could not change the suction (${err.message}).`);
        }
      }
    });
    active.onSet(async (value) => {
      const on = Number(value) === 1;
      if (on === spot.running) return;
      if (on) {
        spot.running = true;
        spot.startedAt = Date.now();
        try {
          await this.channel.send("set_custom_mode", [p.suctionCodes[accessory.context.level]]);
          await this.channel.send("app_spot", []);
          this.log.info(`${name}: started (suction ${accessory.context.level}).`);
        } catch (err) {
          spot.running = false;
          this.log.warn(`${name}: could not start (${err.message}).`);
          setTimeout(() => active.updateValue(0), 300);
          return;
        }
      } else {
        spot.running = false;
        spot.startedAt = 0;
        try {
          await this.channel.send("app_stop", []);
          await this.channel.send("app_charge", []);
          this.log.info(`${name}: stopped, the robot goes back to the dock.`);
        } catch (err) {
          this.log.warn(`${name}: could not stop (${err.message}).`);
        }
      }
      p.refreshStatusSoon(this.robot.duid, 3000);
    });
    active.updateValue(0);
    speed.updateValue(p.levelToSpeed(accessory.context.level));
    return uuid;
  }

  // ---------- maintenance

  setupMaintenance() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("maintenance");
    const { uuid, accessory, nameChanged } = this.accessory("maintenance", name);
    const contact = this.service(accessory, Service.ContactSensor, name, undefined, nameChanged);
    const parts = [];
    // The wear of each part, with "reset" after a replacement. Home shows these on a fan, so they
    // live on the spot clean fan when there is one, else on this accessory.
    const host = this.spot ? this.spot.accessory : accessory;
    for (const part of CONSUMABLES) {
      const label = part[this.lang];
      const svc = this.service(host, Service.FilterMaintenance, label, part.key, true);
      svc.getCharacteristic(Characteristic.FilterLifeLevel).onGet(() => this.lifeOf(part));
      svc.getCharacteristic(Characteristic.FilterChangeIndication).onGet(() => (this.lifeOf(part) <= 0 ? 1 : 0));
      if (!svc.testCharacteristic(Characteristic.ResetFilterIndication)) svc.addOptionalCharacteristic(Characteristic.ResetFilterIndication);
      svc.getCharacteristic(Characteristic.ResetFilterIndication).onSet(() => this.resetConsumable(part));
      if (this.spot && host === this.spot.accessory) this.spot.fan.addLinkedService(svc);
      parts.push({ part, svc });
    }
    // Earlier copies of these on the other accessory are removed.
    const other = host === accessory ? this.spot && this.spot.accessory : accessory;
    if (other) for (const part of CONSUMABLES) {
      const old = other.getServiceById(Service.FilterMaintenance, part.key);
      if (old) other.removeService(old);
    }
    this.maintenance = { accessory, contact, parts, name, due: accessory.context.due || [] };
    contact.getCharacteristic(Characteristic.ContactSensorState).onGet(() => this.maintenanceValue());
    contact.updateCharacteristic(Characteristic.ContactSensorState, this.maintenanceValue());
    return uuid;
  }

  lifeOf(part) {
    const worked = this.wear ? Number(this.wear[part.key]) : NaN;
    if (!Number.isFinite(worked)) return 100;
    return Math.max(0, Math.min(100, Math.round(100 - (worked / part.life) * 100)));
  }

  maintenanceValue() {
    const C = this.api.hap.Characteristic.ContactSensorState;
    return this.maintenance && this.maintenance.due.length ? C.CONTACT_NOT_DETECTED : C.CONTACT_DETECTED;
  }

  async readConsumables() {
    const answer = await this.channel.send("get_consumable", [], { background: true });
    const item = Array.isArray(answer) ? answer[0] : answer;
    if (!item || typeof item !== "object") return;
    this.wear = item;
    this.showConsumables();
  }

  showConsumables() {
    const m = this.maintenance;
    if (!m) return;
    const { Characteristic } = this.api.hap;
    const due = [];
    for (const { part, svc } of m.parts) {
      const life = this.lifeOf(part);
      svc.updateCharacteristic(Characteristic.FilterLifeLevel, life);
      svc.updateCharacteristic(Characteristic.FilterChangeIndication, life <= 0 ? 1 : 0);
      if (life <= 0) due.push(part[this.lang]);
    }
    const before = m.due.join(",");
    m.due = due;
    m.accessory.context.due = due;
    if (before !== due.join(",")) {
      this.log.info(due.length ? `${m.name}: due for replacement or cleaning: ${due.join(", ")}.` : `${m.name}: nothing is due.`);
    }
    m.contact.updateCharacteristic(Characteristic.ContactSensorState, this.maintenanceValue());
    this.log.debug(`${m.name}: ${m.parts.map(({ part }) => `${part.en} ${this.lifeOf(part)}%`).join(", ")}`);
  }

  async resetConsumable(part) {
    const label = part[this.lang];
    try {
      await this.channel.send("reset_consumable", [part.key]);
      if (this.wear) this.wear = { ...this.wear, [part.key]: 0 };
      this.log.info(`${this.maintenance.name}: ${label} reset (replaced or cleaned).`);
    } catch (err) {
      this.log.warn(`${this.maintenance.name}: could not reset ${label} (${err.message}).`);
    }
    this.showConsumables();
    setTimeout(() => this.readConsumables().catch(() => {}), 3000).unref?.();
  }

  // ---------- error sensor

  setupError() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("error");
    const { uuid, accessory, nameChanged } = this.accessory("error", name);
    const contact = this.service(accessory, Service.ContactSensor, name, undefined, nameChanged);
    this.errorSensor = { accessory, contact, name, code: accessory.context.code || 0 };
    this.code = this.errorSensor.code;
    contact.getCharacteristic(Characteristic.ContactSensorState).onGet(() => this.errorValue());
    contact.updateCharacteristic(Characteristic.ContactSensorState, this.errorValue());
    return uuid;
  }

  errorValue() {
    const C = this.api.hap.Characteristic.ContactSensorState;
    return this.errorSensor && this.errorSensor.code ? C.CONTACT_NOT_DETECTED : C.CONTACT_DETECTED;
  }

  // ---------- stuck and dock sensors (open while the robot has one of their errors)

  setupCodeSensor(kind, codes) {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf(kind);
    const { uuid, accessory, nameChanged } = this.accessory(kind, name);
    const contact = this.service(accessory, Service.ContactSensor, name, undefined, nameChanged);
    const sensor = { kind, codes, accessory, contact, name, open: accessory.context.open === true };
    this.codeSensors.push(sensor);
    contact.getCharacteristic(Characteristic.ContactSensorState).onGet(() => this.contactValue(sensor.open));
    contact.updateCharacteristic(Characteristic.ContactSensorState, this.contactValue(sensor.open));
    return uuid;
  }

  contactValue(open) {
    const C = this.api.hap.Characteristic.ContactSensorState;
    return open ? C.CONTACT_NOT_DETECTED : C.CONTACT_DETECTED;
  }

  showOpen(sensor, open, why) {
    if (sensor.open === open) return;
    sensor.open = open;
    sensor.accessory.context.open = open;
    sensor.contact.updateCharacteristic(this.api.hap.Characteristic.ContactSensorState, this.contactValue(open));
    this.log.info(open ? `${sensor.name}: open: ${why}.` : `${sensor.name}: closed.`);
  }

  // ---------- stuck in a room (one sensor per room: opens when the robot is stuck there)

  setupStuckIn(room) {
    const { Service, Characteristic } = this.api.hap;
    // On a robot with several maps (floors), a room name used on two floors gets its floor's name.
    const multiMap = new Set(this.rooms.map((r) => r.map)).size > 1;
    const twice = multiMap && this.rooms.filter((r) => r.name.trim().toLowerCase() === room.name.trim().toLowerCase()).length > 1;
    const name = this.text.stuckIn(this.robot.name, twice ? `${room.name} (${room.mapName || `map ${room.map}`})` : room.name);
    // The rooms of the map first saved keep the accessory they always had.
    const key = room.primary === false && room.map != null ? `stuck-room-map${room.map}-${room.segmentId}` : `stuck-room-${room.segmentId}`;
    const { uuid, accessory, nameChanged } = this.accessory(key, name);
    const contact = this.service(accessory, Service.ContactSensor, name, undefined, nameChanged);
    const sensor = { kind: "stuckIn", room, accessory, contact, name, open: accessory.context.open === true };
    this.roomSensors.set(`${room.map ?? ""}:${Number(room.segmentId)}`, sensor);
    contact.getCharacteristic(Characteristic.ContactSensorState).onGet(() => this.contactValue(sensor.open));
    contact.updateCharacteristic(Characteristic.ContactSensorState, this.contactValue(sensor.open));
    return uuid;
  }

  /** The room the robot stands in, from a fresh map; else the room it was last seen cleaning. */
  async roomOfRobot() {
    try {
      const map = await this.channel.getMap(10000);
      const room = map ? roomAt(map) : null;
      if (room != null) return { room, how: "map" };
    } catch (err) {
      this.log.debug(`${this.robot.name}: no map to find the room (${err.message}).`);
    }
    return this.lastRoom != null ? { room: this.lastRoom, how: "last seen" } : null;
  }

  /** The robot got stuck (or got free): open the sensor of the room it is in, close the others. */
  async stuckRoomChanged(stuck, what) {
    const turn = ++this.locating;
    if (!stuck) {
      for (const sensor of this.roomSensors.values()) this.showOpen(sensor, false);
      return;
    }
    const found = await this.roomOfRobot();
    if (turn !== this.locating || this.stopped) return; // freed (or stuck again) in the meantime
    // Room numbers are only good on their own map: the one the robot has loaded.
    const loaded = mapOf(this.last) ?? (this.platform.currentMaps ? this.platform.currentMaps.get(this.robot.duid) : null);
    const sensor = found ? this.roomSensors.get(`${loaded ?? ""}:${Number(found.room)}`) || this.roomSensors.get(`:${Number(found.room)}`) : null;
    for (const other of this.roomSensors.values()) if (other !== sensor) this.showOpen(other, false);
    if (sensor) this.showOpen(sensor, true, `${what} (room from the ${found.how})`);
    else this.log.info(`${this.robot.name}: stuck (${what}), but the room it is in is not known${found ? ` (room ${found.room})` : ""}.`);
  }

  // ---------- clean not finished (opens when a clean ends before it was finished)

  setupIncomplete() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("incomplete");
    const { uuid, accessory, nameChanged } = this.accessory("incomplete", name);
    const contact = this.service(accessory, Service.ContactSensor, name, undefined, nameChanged);
    const sensor = { kind: "incomplete", accessory, contact, name, open: accessory.context.open === true };
    this.incomplete = sensor;
    contact.getCharacteristic(Characteristic.ContactSensorState).onGet(() => this.contactValue(sensor.open));
    contact.updateCharacteristic(Characteristic.ContactSensorState, this.contactValue(sensor.open));
    return uuid;
  }

  /** The robot's newest clean record: { begin, end, complete, finish_reason, area, error }. */
  async lastCleanRecord() {
    const summary = await this.channel.send("get_clean_summary", [], { background: true });
    const s = Array.isArray(summary) && summary.length === 1 && summary[0] && typeof summary[0] === "object" && !Array.isArray(summary[0]) ? summary[0] : summary;
    const ids = Array.isArray(s) ? s[3] : s && s.records;
    if (!Array.isArray(ids) || !ids.length) return null;
    const answer = await this.channel.send("get_clean_record", [ids[0]], { background: true });
    let r = Array.isArray(answer) ? answer[0] : answer;
    if (Array.isArray(r)) r = { begin: r[0], end: r[1], duration: r[2], area: r[3], error: r[4], complete: r[5], start_type: r[6], clean_type: r[7], finish_reason: r[8] };
    return r && typeof r === "object" ? r : null;
  }

  /** A clean ended: was it finished? The robot writes its record soon after, so look again a few times. */
  async checkClean(clean, tries = 5) {
    if (this.stopped || !this.incomplete || this.clean) return;
    let record = null;
    try {
      record = await this.lastCleanRecord();
    } catch (err) {
      this.log.debug(`${this.incomplete.name}: clean record not read (${err.message}).`);
    }
    const ended = record && Number(record.end) * 1000 >= clean.startedAt - 5000;
    if (!ended) {
      if (tries > 1) {
        const t = setTimeout(() => this.checkClean(clean, tries - 1).catch(() => {}), this.recordWait[1]);
        t.unref?.();
        this.timers.push(t);
      }
      return;
    }
    const complete = Number(record.complete) !== 0;
    const area = Math.round(Number(record.area) / 1e6);
    this.log.info(
      `${this.incomplete.name}: the clean ended ${complete ? "finished" : "before it was finished"}` +
        ` (complete=${record.complete}, finish reason ${record.finish_reason ?? "?"}, error ${record.error ?? 0}, ${Number.isFinite(area) ? area : "?"} m²${clean.halted ? ", stopped on the way" : ""}).`
    );
    if (!complete && !clean.halted) this.showOpen(this.incomplete, true, "the clean ended before it was finished");
  }

  // ---------- go to dock (a button: sends the robot back to its dock wherever it is)

  setupHome() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("home");
    const { uuid, accessory, nameChanged } = this.accessory("home", name);
    const sw = this.service(accessory, Service.Switch, name, undefined, nameChanged);
    this.home = { accessory, sw, name, busy: false };
    const on = sw.getCharacteristic(Characteristic.On);
    on.onGet(() => this.home.busy);
    on.onSet(async (value) => {
      if (!value) return;
      this.home.busy = true;
      // Answer Home at once; going home takes a few seconds and is followed in the log.
      this.homeRun = this.goHome().catch((err) => this.log.warn(`${this.home.name}: ${err.message}`));
      const t = setTimeout(() => {
        this.home.busy = false;
        on.updateValue(false);
      }, 1000);
      t.unref?.();
      this.timers.push(t);
    });
    on.updateValue(false);
    return uuid;
  }

  /** Send the robot to its dock, unless it is there already or on its way. */
  async goHome() {
    const name = this.home ? this.home.name : this.robot.name;
    let status = this.last;
    try {
      const answer = await this.channel.send("get_status", []);
      const fresh = Array.isArray(answer) ? answer[0] : answer;
      if (fresh && typeof fresh.state === "number") status = fresh;
    } catch (err) {
      this.log.debug(`${name}: status not read (${err.message}), going by the last one.`);
    }
    const state = status ? Number(status.state) : NaN;
    if (DOCKED_STATES.has(state)) {
      this.log.info(`${name}: the robot is on the dock already, nothing to do.`);
      return;
    }
    if (GOING_HOME_STATES.has(state)) {
      this.log.info(`${name}: the robot is on its way to the dock already.`);
      return;
    }
    try {
      // A clean going on (or paused) is ended first, so the robot does not take it up again later.
      if (status && (Number(status.in_cleaning) > 0 || CLEANING_STATES.has(state) || state === 10)) {
        await this.channel.send("app_stop", []).catch((err) => this.log.debug(`${name}: app_stop: ${err.message}`));
      }
      // Right after a stop the robot refuses "go to the dock" for a moment: the plugin's own
      // patient way of sending it home waits and tries again.
      await this.platform.sendToDock({ channel: this.channel, robot: this.robot, name });
      this.log.info(`${name}: the robot goes back to the dock (state was ${Number.isFinite(state) ? state : "unknown"}).`);
      // Make sure it really set off; if not, ask again.
      for (let check = 1; check <= 2; check++) {
        await new Promise((r) => setTimeout(r, this.homeCheckMs));
        if (this.stopped) return;
        const answer = await this.channel.send("get_status", []).catch(() => null);
        const now = Array.isArray(answer) ? answer[0] : answer;
        const st = now ? Number(now.state) : NaN;
        if (!Number.isFinite(st) || DOCKED_STATES.has(st) || GOING_HOME_STATES.has(st)) return;
        this.log.info(`${name}: the robot has not set off for the dock (state ${st}), asking again.`);
        if (Number(now.in_cleaning) > 0 || CLEANING_STATES.has(st) || st === 10) {
          await this.channel.send("app_stop", []).catch(() => {});
        }
        await this.platform.sendToDock({ channel: this.channel, robot: this.robot, name });
      }
    } catch (err) {
      this.log.warn(`${name}: could not send the robot to the dock (${err.message}).`);
    }
    this.platform.refreshStatusSoon(this.robot.duid, 3000);
  }

  // ---------- Do Not Disturb

  setupDnd() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("dnd");
    const { uuid, accessory, nameChanged } = this.accessory("dnd", name);
    const sw = this.service(accessory, Service.Switch, name, undefined, nameChanged);
    if (!accessory.context.hours) accessory.context.hours = [22, 0, 8, 0];
    this.dnd = { accessory, sw, name, on: accessory.context.on === true };
    const on = sw.getCharacteristic(Characteristic.On);
    on.onGet(() => this.dnd.on);
    on.onSet(async (value) => {
      const want = !!value;
      try {
        if (want) await this.channel.send("set_dnd_timer", accessory.context.hours);
        else await this.channel.send("close_dnd_timer", []);
        this.dnd.on = want;
        accessory.context.on = want;
        const [sh, sm, eh, em] = accessory.context.hours;
        const pad = (n) => String(n).padStart(2, "0");
        this.log.info(`${name}: ${want ? `on (${pad(sh)}:${pad(sm)}-${pad(eh)}:${pad(em)})` : "off"}.`);
      } catch (err) {
        this.log.warn(`${name}: could not turn ${want ? "on" : "off"} (${err.message}).`);
        setTimeout(() => on.updateValue(this.dnd.on), 300);
      }
    });
    on.updateValue(this.dnd.on);
    return uuid;
  }

  // ---------- volume

  setupVolume() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("volume");
    const { uuid, accessory, nameChanged } = this.accessory("volume", name);
    const light = this.service(accessory, Service.Lightbulb, name, undefined, nameChanged);
    const level = Number.isInteger(accessory.context.volume) ? accessory.context.volume : 50;
    this.volume = { accessory, light, name, level, last: Number.isInteger(accessory.context.last) && accessory.context.last > 0 ? accessory.context.last : 50 };
    const v = this.volume;
    const on = light.getCharacteristic(Characteristic.On);
    const brightness = light.getCharacteristic(Characteristic.Brightness);
    on.onGet(() => v.level > 0);
    brightness.onGet(() => Math.max(v.level, 1));
    const setVolume = async (level) => {
      level = Math.max(0, Math.min(100, Math.round(level)));
      if (level === v.level) return;
      try {
        await this.channel.send("change_sound_volume", [level]);
        this.showVolume(level);
        this.log.info(`${name}: ${level}%.`);
      } catch (err) {
        this.log.warn(`${name}: could not change the volume (${err.message}).`);
        setTimeout(() => this.showVolume(v.level), 300);
      }
    };
    on.onSet(async (value) => {
      if (!value) return setVolume(0); // off: silent
      if (v.level === 0) return setVolume(v.last); // on again: the volume before
    });
    brightness.onSet((value) => setVolume(Number(value)));
    this.showVolume(v.level);
    return uuid;
  }

  showVolume(level) {
    const v = this.volume;
    if (!v) return;
    const { Characteristic } = this.api.hap;
    v.level = level;
    if (level > 0) v.last = level;
    v.accessory.context.volume = level;
    v.accessory.context.last = v.last;
    v.light.updateCharacteristic(Characteristic.On, level > 0);
    if (level > 0) v.light.updateCharacteristic(Characteristic.Brightness, level);
  }

  // ---------- settings read from the robot (a change in the Roborock app shows up within 10 minutes)

  async readSettings() {
    if (this.dnd) {
      try {
        const answer = await this.channel.send("get_dnd_timer", [], { background: true });
        const t = Array.isArray(answer) ? answer[0] : answer;
        if (t && typeof t === "object") {
          const hours = [t.start_hour, t.start_minute, t.end_hour, t.end_minute].map(Number);
          if (hours.every(Number.isInteger)) this.dnd.accessory.context.hours = hours;
          if (t.enabled !== undefined) {
            this.dnd.on = Number(t.enabled) === 1;
            this.dnd.accessory.context.on = this.dnd.on;
            this.dnd.sw.updateCharacteristic(this.api.hap.Characteristic.On, this.dnd.on);
          }
        }
      } catch (err) {
        this.log.debug(`${this.dnd.name}: not read (${err.message}).`);
      }
    }
    if (this.volume) {
      try {
        const answer = await this.channel.send("get_sound_volume", [], { background: true });
        const level = Number(Array.isArray(answer) ? answer[0] : answer);
        if (Number.isFinite(level)) this.showVolume(Math.max(0, Math.min(100, Math.round(level))));
      } catch (err) {
        this.log.debug(`${this.volume.name}: not read (${err.message}).`);
      }
    }
  }

  /** Notice a clean starting (closes "clean not finished") and ending (checks it). */
  followClean(status) {
    const state = Number(status.state);
    const busy = Number(status.in_cleaning) > 0 || CLEANING_STATES.has(state);
    if (busy && !this.clean) {
      this.clean = { startedAt: Date.now(), halted: false };
      if (this.incomplete) this.showOpen(this.incomplete, false);
      return;
    }
    if (!this.clean) return;
    if (HALTED_STATES.has(state)) this.clean.halted = true;
    else if (CLEANING_STATES.has(state)) this.clean.halted = false; // went on cleaning
    if (Number(status.in_cleaning) === 0 && !CLEANING_STATES.has(state) && HOMEWARD_STATES.has(state)) {
      const clean = this.clean;
      this.clean = null;
      if (this.finished) this.cleanFinished(clean, state);
      if (!this.incomplete) return;
      const t = setTimeout(() => this.checkClean(clean).catch(() => {}), this.recordWait[0]);
      t.unref?.();
      this.timers.push(t);
    }
  }

  // ---------- clean finished (opens for a minute when a clean ends on its own, for an announcement)

  setupFinished() {
    const { Service, Characteristic } = this.api.hap;
    const name = this.nameOf("finished");
    const { uuid, accessory, nameChanged } = this.accessory("finished", name);
    const contact = this.service(accessory, Service.ContactSensor, name, undefined, nameChanged);
    const sensor = { kind: "finished", accessory, contact, name, open: false };
    accessory.context.open = false;
    this.finished = sensor;
    contact.getCharacteristic(Characteristic.ContactSensorState).onGet(() => this.contactValue(sensor.open));
    contact.updateCharacteristic(Characteristic.ContactSensorState, this.contactValue(false));
    return uuid;
  }

  /** A clean ended: open "clean finished" for a moment, unless it was stopped by hand on the way. */
  cleanFinished(clean, state) {
    const sensor = this.finished;
    if (clean.halted) {
      this.log.info(`${sensor.name}: the clean was stopped by hand, not announced.`);
      return;
    }
    this.showOpen(sensor, true, `the clean finished (state ${state})`);
    const t = setTimeout(() => this.showOpen(sensor, false), this.finishedOpenMs);
    t.unref?.();
    this.timers.push(t);
  }

  // ---------- the robot's status changed

  statusChanged(status) {
    if (!status || typeof status.state !== "number") return;
    this.last = status;
    const { Characteristic } = this.api.hap;
    if (this.spot) {
      const running = status.state === 11;
      if (running) this.spot.startedAt = 0; // the start is seen: from now on the robot's word counts
      // Right after "start", the robot may not show it yet.
      const settling = this.spot.running && Date.now() - this.spot.startedAt < 20000;
      if (running !== this.spot.running && !(settling && !running)) {
        this.spot.running = running;
        this.spot.fan.updateCharacteristic(Characteristic.Active, running ? 1 : 0);
        this.log.info(`${this.spot.accessory.context.name}: ${running ? "cleaning" : "done"}.`);
      }
    }
    // The robot's error now.
    const code = Number(status.error_code);
    let now = this.code;
    if (ERROR_STATES.has(status.state)) now = Number.isFinite(code) && code > 0 ? code : now || -1;
    else if (Number.isFinite(code)) now = code > 0 && status.state !== 8 && status.state !== 100 ? code : 0;
    else now = 0;
    const changed = now !== this.code;
    this.code = now;
    const what = now > 0 ? ERRORS[now] || `error ${now}` : "error";
    if (this.errorSensor && now !== this.errorSensor.code) {
      this.errorSensor.code = now;
      this.errorSensor.accessory.context.code = now;
      this.errorSensor.contact.updateCharacteristic(Characteristic.ContactSensorState, this.errorValue());
      this.log.info(now ? `${this.errorSensor.name}: open: ${what} (state ${status.state}).` : `${this.errorSensor.name}: closed.`);
    }
    // The robot gave up on the way to its dock: it was heading home and stopped short, off the dock.
    // Some robots (S8) say so only in the app's notification, with no error code in their status.
    const st = Number(status.state);
    if (GOING_HOME_STATES.has(st)) this.headingHome = true;
    else if (DOCKED_STATES.has(st) || CLEANING_STATES.has(st)) {
      this.headingHome = false;
      this.dockLost = false;
    } else if (this.headingHome && GAVE_UP_STATES.has(st)) {
      this.headingHome = false;
      this.dockLost = true;
      this.log.info(`${this.robot.name}: stopped on the way to the dock (state ${st}, error ${status.error_code ?? "none"}).`);
    }
    const isOpen = (sensor) => sensor.codes.has(now) || (sensor.kind === "dock" && !!this.dockLost);
    if (changed || this.codeSensors.some((x) => x.open !== isOpen(x))) {
      for (const sensor of this.codeSensors) {
        const why = sensor.codes.has(now) ? `${what} (state ${status.state})` : `stopped on the way to the dock (state ${status.state})`;
        this.showOpen(sensor, isOpen(sensor), why);
      }
    }
    if (this.incomplete || this.finished) this.followClean(status);
    if (this.roomSensors.size) {
      if (CLEANING_STATES.has(Number(status.state))) {
        const seen = this.platform.roomsNow && this.platform.roomsNow.get(this.robot.duid);
        const here = seen ? (seen.candidate != null ? seen.candidate : seen.room) : null;
        if (here != null) this.lastRoom = here;
      } else if (HOMEWARD_STATES.has(Number(status.state))) {
        this.lastRoom = null;
      }
      const stuck = STUCK_ERRORS.has(now);
      if (stuck !== this.wasStuck) {
        this.wasStuck = stuck;
        this.stuckRoomChanged(stuck, what).catch((err) => this.log.debug(`${this.robot.name}: ${err.message}`));
      }
    }
    // A clean that just ended wore the parts: read them again.
    if (this.maintenance && (status.state === 8 || status.state === 100) && this.lastState !== undefined && this.lastState !== status.state && ![8, 100].includes(this.lastState)) {
      setTimeout(() => this.readConsumables().catch(() => {}), 5000).unref?.();
    }
    this.lastState = status.state;
  }
}

module.exports = { RobotExtras, CONSUMABLES, ERRORS, STUCK_ERRORS, DOCK_ERRORS };
