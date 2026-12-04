import { useState } from "react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

const GRADIENTS: Record<string, string> = {
  "Silk Sarees": "from-[#7A1E3A] to-[#B8475F]",
  "Cotton Sarees": "from-[#2F6F5E] to-[#6FA88E]",
  "Designer Sarees": "from-[#5B2A6E] to-[#A46BB5]",
  "Salwar & Kurtis": "from-[#B5546E] to-[#E8A0A8]",
  Lehengas: "from-[#8E2C48] to-[#D98E48]",
  "Men's Ethnic": "from-[#3E4A6B] to-[#7D8DB5]",
  "Men's Formal": "from-[#2B3440] to-[#6B7785]",
  "Kids Wear": "from-[#D98E48] to-[#F2C46D]",
  "Dhotis & Veshtis": "from-[#8C7A55] to-[#D9C9A0]",
  "Home Textiles": "from-[#4F6D7A] to-[#9BB8C4]",
  Accessories: "from-[#9C6B30] to-[#E2B866]",
};

export function ProductThumb({ name, category, imageUrl, className }: { name: string; category: string; imageUrl?: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (imageUrl && !broken)
    return <img src={imageUrl} alt={name} onError={() => setBroken(true)} className={cn("object-cover", className)} loading="lazy" />;
  return (
    <div
      className={cn(
        "relative grid place-items-center overflow-hidden bg-gradient-to-br text-white",
        GRADIENTS[category] ?? "from-[#7A1E3A] to-[#C9A24B]",
        className,
      )}
    >
      <svg className="absolute inset-0 h-full w-full opacity-20" aria-hidden>
        <pattern id={`zari-${category.length}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 8 L8 0 L16 8 L8 16 Z" fill="none" stroke="#fff" strokeWidth="0.6" />
        </pattern>
        <rect width="100%" height="100%" fill={`url(#zari-${category.length})`} />
      </svg>
      <span className="relative font-heading text-2xl font-semibold tracking-wide drop-shadow-sm">{initials(name)}</span>
      <span className="absolute inset-x-0 bottom-0 h-1 bg-[#E7C98A]/80" />
    </div>
  );
}
