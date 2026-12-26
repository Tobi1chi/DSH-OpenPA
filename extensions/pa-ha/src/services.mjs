const word = /^[a-z][a-z0-9-]{0,63}$/;

function label(value, fallback) {
  const clean = String(value ?? "").replace(/[^\p{L}\p{N}、，（）·-]+/gu, " ").replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return [...(clean || fallback)].slice(0, 36).join("").trim();
}

const oneLine = value => String(value ?? "").replace(/\s+/g, " ").trim();
const isObject = value => !!value && typeof value === "object" && !Array.isArray(value);

/** Collapsed sections only group fields on the settings page. */
function flatten(fields) {
  return Object.entries(isObject(fields) ? fields : {}).flatMap(([name, field]) =>
    isObject(field?.fields) ? flatten(field.fields) : [[name, isObject(field) ? field : {}]]);
}

/** Home Assistant validates the value. This only tells the model what to send. */
function parameter(field, about) {
  const [kind, rule] = Object.entries(isObject(field.selector) ? field.selector : {})[0] ?? [];
  const notes = [about];
  let type = "json";
  if (kind === "boolean") type = "boolean";
  else if (kind === "number") {
    type = "number";
    if (rule?.min !== undefined || rule?.max !== undefined) notes.push(`范围 ${rule.min ?? "不限"} 到 ${rule.max ?? "不限"}${rule.unit_of_measurement ? ` ${rule.unit_of_measurement}` : ""}`);
  } else if (kind === "select" && Array.isArray(rule?.options))
    notes.push(`可选 ${rule.options.map(option => option?.value ?? option).join("、")}${rule.multiple ? "，可传数组" : ""}`);
  else if (kind && kind !== "text") notes.push(`类型 ${kind}`);
  if (field.example !== undefined) notes.push(`例如 ${typeof field.example === "string" ? field.example : JSON.stringify(field.example)}`);
  return { type, description: notes.map(note => oneLine(note).replace(/[。.]$/, "")).filter(Boolean).join("。"), ...(field.required === true ? { required: true } : {}) };
}

const targets = {
  entity_id: "目标实体，多个用英文逗号分隔。用 pa ha devices 查。",
  area_id: "目标区域 ID，作用于区域里的全部匹配设备。",
  device_id: "目标设备 ID。",
};

/**
 * Turn the reply of get_services into command groups. Core integrations keep
 * their wording in translations, scripts and custom ones carry their own.
 */
export function commandGroups(services, texts = {}) {
  const groups = new Map();
  for (const [domain, actions] of Object.entries(isObject(services) ? services : {})) {
    const group = domain.replaceAll("_", "-");
    if (!word.test(group) || !isObject(actions)) continue;
    const commands = new Map();
    for (const [service, raw] of Object.entries(actions)) {
      const command = service.replaceAll("_", "-");
      if (!word.test(command)) continue;
      const spec = isObject(raw) ? raw : {}, prefix = `component.${domain}.services.${service}.`;
      const fill = value => oneLine(value).replace(/\{(\w+)\}/g, (all, key) => spec.description_placeholders?.[key] ?? all);
      const text = (key, own) => fill(texts[prefix + key] ?? own);
      const parameters = spec.target ? Object.fromEntries(Object.entries(targets).map(([name, description]) => [name, { type: "json", description }])) : {};
      for (const [name, field] of flatten(spec.fields))
        parameters[name] = parameter(field, text(`fields.${name}.description`, field.description) || text(`fields.${name}.name`, field.name));
      const reply = isObject(spec.response);
      commands.set(command, {
        domain, service, reply, parameters,
        summary: label(text("name", spec.name), command),
        description: [
          text("description", spec.description) || text("name", spec.name),
          `调用 Home Assistant 服务 ${domain}.${service}，返回这次调用改变的实体。${reply ? "response 是服务的返回内容。" : ""}`,
          "changed 为空时，设备可能已在目标状态或稍后才更新，用 pa ha devices 核对。",
        ].filter(Boolean).join("\n"),
      });
    }
    if (commands.size) groups.set(group, { summary: label(domain.replaceAll("_", " "), group), commands });
  }
  return groups;
}

const LIST_LIMIT = 100;
export function deviceList(states, { domain, query } = {}) {
  const wanted = oneLine(query).toLowerCase();
  const lines = states.filter(({ entity_id: id }) => !domain || id.startsWith(`${domain}.`)).map(state => {
    const { friendly_name: name, unit_of_measurement: unit } = state.attributes ?? {};
    return [state.entity_id, oneLine(name), oneLine(state.state) + (unit ? ` ${unit}` : "")].filter(Boolean).join("  ");
  }).filter(line => !wanted || line.toLowerCase().includes(wanted)).sort();
  if (!lines.length) return "没有匹配的实体。";
  const rest = lines.length - LIST_LIMIT;
  return lines.slice(0, LIST_LIMIT).join("\n") + (rest > 0 ? `\n另有 ${rest} 个，用 domain 或 query 缩小范围。` : "");
}
