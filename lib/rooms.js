"use strict";


/**
 * The rooms in a saved rooms-<robot>.json: up to 1.21 a plain list, from 1.22 one list per map
 * ({ maps: { <flag>: { name, rooms } }, current, pending }). `loadedOnly`: only the map the robot had loaded.
 */
function roomList(saved, loadedOnly = false) {
  if (Array.isArray(saved)) return saved;
  if (!saved || typeof saved !== "object" || !saved.maps || typeof saved.maps !== "object") return [];
  const flags = Object.keys(saved.maps);
  const pick = loadedOnly && saved.current != null && saved.maps[saved.current] ? [String(saved.current)] : flags;
  const out = [];
  for (const flag of pick) for (const r of (saved.maps[flag] && saved.maps[flag].rooms) || []) out.push(r);
  if (!loadedOnly && Array.isArray(saved.pending)) for (const r of saved.pending) out.push(r);
  return out;
}

module.exports = { roomList };
