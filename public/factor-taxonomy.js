// Controlled categories; no free text, prices, or personal attributes.
export const factorChoices=Object.freeze({
 "闲置好物":{factor:["spec","condition","comparables","delivery","limits"],gap:["spec","condition","proof","delivery","limits"]},
 "技能服务":{factor:["scope","comparables","delivery","limits","feasibility"],gap:["scope","proof","delivery","limits","feasibility"]},
 "奇怪需求":{factor:["scope","comparables","delivery","limits","feasibility"],gap:["scope","proof","delivery","limits","feasibility"]}
});
const labels={
 spec:["型号、规格与配件","Model, specs and accessories"],condition:["成色与使用状态","Condition and wear"],
 comparables:["可比对象或替代方案","Comparable items or alternatives"],scope:["实际范围与工作量","Scope and effort"],
 delivery:["交付、时间与方式","Delivery, timing and logistics"],limits:["限制、缺陷与风险","Limitations, defects and risks"],
 feasibility:["可行性与所需能力","Feasibility and required expertise"],proof:["实拍、样例或可核对说明","Photos, examples or verifiable details"]
};
export const factorLabel=(code,en)=>labels[code]?.[en?1:0]||"";
