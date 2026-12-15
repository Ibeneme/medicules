/* A still "product shot" for medicines without a photo: a medicine carton standing on a light grey
   floor, printed with the drug's real name, strength and form. Colour band per category, so the
   grid reads like a pharmacy shelf. No animation. */

const BANDS: Record<string, string> = {
  analgesic: "#e4572e",
  antimalarial: "#2a9d8f",
  antibiotic: "#3a6ea5",
  antacid: "#8e7dbe",
  antidiabetic: "#e9a23b",
  antihistamine: "#5fa8d3",
  antihypertensive: "#c44569",
  electrolyte: "#17a398",
  haematinic: "#b23a48",
  respiratory: "#4c956c",
  supplement: "#f2a541",
};

function bandFor(category?: string, name = "") {
  const key = (category || "").toLowerCase();
  if (BANDS[key]) return BANDS[key];
  const palette = Object.values(BANDS);
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}

export function ProductPack({
  name,
  genericName,
  strength,
  form,
  category,
  rx,
  compact,
}: {
  name: string;
  genericName?: string;
  strength?: string;
  form?: string;
  category?: string;
  rx?: boolean;
  /** small thumbnails (cart lines): just the band and initials */
  compact?: boolean;
}) {
  const band = bandFor(category, genericName || name);
  // "Coartem 80/480mg" → title "Coartem", strength "80/480mg"
  const title = (strength ? name.replace(strength, "") : name).trim() || name;
  const initials = title.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  if (compact)
    return (
      <div className="grid h-full w-full place-items-center bg-[#f3f3f3]">
        <div className="relative grid h-[70%] w-[56%] place-items-center overflow-hidden rounded-[3px] bg-white shadow-sm">
          <span className="absolute inset-x-0 top-0 h-[22%]" style={{ background: band }} />
          <span className="mt-2 text-[10px] font-bold tracking-tight text-neutral-700">{initials}</span>
        </div>
      </div>
    );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#f3f3f3] [container-type:inline-size]">
      {/* floor shadow */}
      <div className="absolute bottom-[17%] left-1/2 h-[6%] w-[52%] -translate-x-1/2 rounded-[50%] bg-black/15 blur-[10px]" />
      {/* carton: side + front */}
      <div className="absolute left-1/2 top-1/2 h-[58%] w-[44%] -translate-x-[46%] -translate-y-[54%]">
        <div className="absolute inset-y-[2%] -left-[9%] w-[12%] origin-right skew-y-[-12deg] rounded-l-[2px]" style={{ background: band, filter: "brightness(.78)" }} />
        <div className="absolute inset-0 flex flex-col overflow-hidden rounded-[3px] bg-white shadow-[0_18px_30px_-18px_rgba(0,0,0,.45)]">
          <div className="h-[24%] w-full" style={{ background: band }}>
            <div className="flex h-full items-center justify-between px-[8%] text-white">
              <span className="text-[3.2cqw] font-semibold uppercase tracking-[0.12em] opacity-90">{category || "Medicine"}</span>
              {rx && <span className="rounded-[2px] bg-white/95 px-[4%] text-[3cqw] font-bold" style={{ color: band }}>Rx</span>}
            </div>
          </div>
          <div className="flex flex-1 flex-col justify-between px-[8%] py-[8%]">
            <div>
              <p className="line-clamp-2 text-[6.2cqw] font-bold leading-[1.05] tracking-tight text-neutral-900">{title}</p>
              {strength && <p className="mt-[4%] text-[4.4cqw] font-semibold" style={{ color: band }}>{strength}</p>}
            </div>
            <div>
              {genericName && genericName.toLowerCase() !== title.toLowerCase() && (
                <p className="line-clamp-1 text-[3.2cqw] text-neutral-500">{genericName}</p>
              )}
              <div className="mt-[5%] flex items-center justify-between border-t border-neutral-100 pt-[5%]">
                <span className="text-[3cqw] uppercase tracking-[0.12em] text-neutral-400">{form || "pack"}</span>
                <span className="h-[3cqw] w-[10cqw] rounded-full" style={{ background: band, opacity: 0.25 }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
