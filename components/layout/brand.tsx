import Image from "next/image";

export function Brand({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <Image src="/icons/icon-192.png" alt="" width={36} height={36} className="size-9 rounded-xl" priority />
      <span className="text-base font-semibold tracking-tight">{name}</span>
    </span>
  );
}
