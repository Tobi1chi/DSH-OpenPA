import assert from "node:assert/strict";
import { test } from "node:test";
import { commandGroups, deviceList } from "../src/services.mjs";

test("commandGroups names commands, flattens sections and keeps Home Assistant's own rules", () => {
  const groups = commandGroups({
    input_select: { select_option: { target: {}, fields: {
      option: { required: true, example: "上班", selector: { text: null } },
      advanced: { collapsed: true, fields: { mode: { selector: { select: { options: ["a", { value: "b", label: "B" }], multiple: true } } }, cycle: { selector: { boolean: null } } } },
    } } },
    script: { "2_lamps": { fields: {} }, movie_night: { name: "看电影 <b>\n开始", description: "打开 {room} 投影", description_placeholders: { room: "客厅" }, fields: {} } },
    "": { broken: {} }, empty: {},
  });
  assert.deepEqual([...groups.keys()], ["input-select", "script"]);
  const select = groups.get("input-select").commands.get("select-option");
  assert.deepEqual(Object.keys(select.parameters), ["entity_id", "area_id", "device_id", "option", "mode", "cycle"]);
  assert.deepEqual(select.parameters.option, { type: "json", description: "例如 上班", required: true });
  assert.equal(select.parameters.mode.description, "可选 a、b，可传数组");
  assert.equal(select.parameters.cycle.type, "boolean");
  assert.equal(select.reply, false);
  // A name that cannot be a command word is still reachable through script turn-on.
  assert.deepEqual([...groups.get("script").commands.keys()], ["movie-night"]);
  const movie = groups.get("script").commands.get("movie-night");
  assert.equal(movie.summary, "看电影 b 开始");
  assert.match(movie.description, /^打开 客厅 投影\n/);
  assert.equal(commandGroups(null).size, 0);
});

test("deviceList filters and says how many entities it left out", () => {
  const states = Array.from({ length: 130 }, (_, i) => ({ entity_id: `sensor.s${i}`, state: String(i), attributes: { unit_of_measurement: "W" } }));
  assert.match(deviceList(states, { domain: "sensor" }), /另有 30 个/);
  assert.equal(deviceList(states, { query: "s129" }), "sensor.s129  129 W");
  assert.equal(deviceList(states, { domain: "light" }), "没有匹配的实体。");
});
