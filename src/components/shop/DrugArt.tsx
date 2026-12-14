"use client";

/* Colourful, softly animated 3D drug artwork for products without a photo.
   Shape follows the dosage form; colours are derived from the drug's name so each drug looks distinct
   but always the same. Pure CSS (no images, no libraries). Honors prefers-reduced-motion. */

const PALETTES: [string, string, string][] = [
  ["#ff6b6b", "#ffd93d", "#ffe9e9"],
  ["#4d96ff", "#6bcbff", "#e8f2ff"],
  ["#845ef7", "#f783ac", "#f3ecff"],
  ["#20c997", "#94d82d", "#e6fcf5"],
  ["#ff922b", "#ffd43b", "#fff4e6"],
  ["#f06595", "#cc5de8", "#fff0f6"],
  ["#15aabf", "#4c6ef5", "#e3fafc"],
  ["#fa5252", "#4dabf7", "#fff5f5"],
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export type DrugShape = "capsule" | "tablet" | "bottle" | "vial";
export function shapeFor(form?: string): DrugShape {
  const f = (form ?? "").toLowerCase();
  if (/inj|vial|amp/.test(f)) return "vial";
  if (/syrup|susp|solution|liquid|sachet|powder|drop/.test(f)) return "bottle";
  if (/caps/.test(f)) return "capsule";
  return "tablet";
}

const CSS = `
@keyframes da-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes da-spin{0%{transform:rotateY(-28deg) rotateZ(-32deg)}50%{transform:rotateY(28deg) rotateZ(-26deg)}100%{transform:rotateY(-28deg) rotateZ(-32deg)}}
@keyframes da-tilt{0%,100%{transform:rotateX(58deg) rotateZ(0deg)}50%{transform:rotateX(52deg) rotateZ(180deg)}}
@keyframes da-sway{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@keyframes da-shadow{0%,100%{transform:scaleX(1);opacity:.28}50%{transform:scaleX(.8);opacity:.16}}
@keyframes da-orb{0%,100%{transform:translate(0,0)}50%{transform:translate(6px,-6px)}}
.da-root{position:relative;display:grid;place-items:center;width:100%;height:100%;perspective:600px;overflow:hidden}
.da-float{animation:da-float 3.6s ease-in-out infinite;transform-style:preserve-3d}
.da-shadow{position:absolute;bottom:14%;width:38%;height:8%;border-radius:50%;background:#000;filter:blur(8px);animation:da-shadow 3.6s ease-in-out infinite}
.da-orb{position:absolute;border-radius:50%;filter:blur(18px);opacity:.55;animation:da-orb 6s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.da-root *{animation:none!important}}
`;

export function DrugArt({ name, form, size = 1, className = "", bare }: { name: string; form?: string; size?: number; className?: string; /** no background of its own (sits on a dark hero) */ bare?: boolean }) {
  const h = hash(name || "drug");
  const [a, b, bg] = PALETTES[h % PALETTES.length];
  const shape = shapeFor(form);
  const delay = `${-(h % 3000) / 1000}s`;
  const s = (px: number) => `${px * size}px`;

  return (
    <div className={`da-root ${className}`} style={{ background: bare ? "transparent" : `radial-gradient(circle at 30% 25%, #ffffff, ${bg})` }} aria-hidden>
      <style>{CSS}</style>
      {!bare && <span className="da-orb" style={{ width: s(90), height: s(90), background: a, top: "8%", left: "6%", animationDelay: delay }} />}
      {!bare && <span className="da-orb" style={{ width: s(70), height: s(70), background: b, bottom: "10%", right: "8%", animationDelay: `${-(h % 2000) / 1000}s` }} />}
      <span className="da-shadow" style={{ animationDelay: delay, ...(bare ? { background: "#fff", opacity: 0.12 } : {}) }} />
      <div className="da-float" style={{ animationDelay: delay }}>
        {shape === "capsule" && (
          <div style={{ animation: "da-spin 5s ease-in-out infinite", animationDelay: delay, transformStyle: "preserve-3d", display: "flex", filter: "drop-shadow(0 10px 14px rgba(0,0,0,.18))" }}>
            <div style={{ width: s(48), height: s(44), borderRadius: `${s(22)} 0 0 ${s(22)}`, background: `linear-gradient(180deg, #fff8 0%, ${a} 30%, ${a} 70%, #0003 100%), ${a}` }} />
            <div style={{ width: s(48), height: s(44), borderRadius: `0 ${s(22)} ${s(22)} 0`, background: `linear-gradient(180deg, #ffffffcc 0%, ${b} 32%, ${b} 70%, #0002 100%)` }} />
          </div>
        )}
        {shape === "tablet" && (
          <div style={{ animation: "da-tilt 7s ease-in-out infinite", animationDelay: delay, transformStyle: "preserve-3d" }}>
            <div
              style={{
                width: s(84),
                height: s(84),
                borderRadius: "50%",
                background: `radial-gradient(circle at 35% 30%, #ffffff 0%, ${bg} 35%, ${a} 100%)`,
                boxShadow: `0 ${s(7)} 0 ${b}, 0 ${s(16)} ${s(22)} rgba(0,0,0,.18), inset 0 ${s(-6)} ${s(12)} rgba(0,0,0,.08)`,
                display: "grid",
                placeItems: "center",
              }}
            >
              <div style={{ width: "70%", height: s(3), borderRadius: 9, background: "rgba(0,0,0,.12)" }} />
            </div>
          </div>
        )}
        {shape === "bottle" && (
          <div style={{ animation: "da-sway 4.5s ease-in-out infinite", animationDelay: delay, display: "flex", flexDirection: "column", alignItems: "center", filter: "drop-shadow(0 12px 14px rgba(0,0,0,.18))" }}>
            <div style={{ width: s(30), height: s(14), borderRadius: `${s(5)} ${s(5)} ${s(2)} ${s(2)}`, background: `linear-gradient(90deg, ${b}, #fff9 45%, ${b})` }} />
            <div style={{ width: s(22), height: s(8), background: `linear-gradient(90deg, ${a}aa, #fff, ${a}aa)` }} />
            <div style={{ position: "relative", width: s(60), height: s(78), borderRadius: s(16), overflow: "hidden", background: `linear-gradient(90deg, ${a}, #ffffffaa 38%, ${a} 70%, #0003)` }}>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "55%", background: `linear-gradient(90deg, ${b}, ${b}cc 40%, ${b})`, opacity: 0.9 }} />
              <div style={{ position: "absolute", left: "16%", right: "16%", top: "30%", height: "34%", borderRadius: s(5), background: "#fffffff0" }} />
            </div>
          </div>
        )}
        {shape === "vial" && (
          <div style={{ animation: "da-sway 4s ease-in-out infinite", animationDelay: delay, display: "flex", flexDirection: "column", alignItems: "center", filter: "drop-shadow(0 12px 14px rgba(0,0,0,.18))" }}>
            <div style={{ width: s(34), height: s(12), borderRadius: s(4), background: `linear-gradient(90deg, ${a}, #fffa 45%, ${a})` }} />
            <div style={{ width: s(26), height: s(8), background: "linear-gradient(90deg,#cbd5e1,#fff,#cbd5e1)" }} />
            <div style={{ position: "relative", width: s(44), height: s(70), borderRadius: `${s(8)} ${s(8)} ${s(14)} ${s(14)}`, overflow: "hidden", background: "linear-gradient(90deg,#e2e8f0cc,#ffffffee 40%,#e2e8f0cc)" }}>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "60%", background: `linear-gradient(90deg, ${b}, ${b}88 45%, ${b})` }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
