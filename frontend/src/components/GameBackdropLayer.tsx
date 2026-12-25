const FLOATING_GAMES = [
  {
    src: "/images/games/valorant.svg",
    alt: "Valorant",
    className: "top-24 left-[2.5%] h-20 w-20 -rotate-12 animate-float-slow hidden sm:flex",
    glow: "rgba(255, 70, 85, 0.25)",
    invert: false,
  },
  {
    src: "/images/games/mlbb.webp",
    alt: "Mobile Legends",
    className: "top-24 right-[2.5%] h-24 w-24 rotate-12 animate-float-reverse hidden sm:flex",
    glow: "rgba(168, 85, 247, 0.25)",
    invert: false,
  },
  {
    src: "/images/games/pubg.svg",
    alt: "PUBG Mobile",
    className: "top-[44%] left-[2%] h-20 w-20 rotate-6 animate-float-reverse hidden md:flex",
    glow: "rgba(245, 158, 11, 0.22)",
    invert: true,
  },
  {
    src: "/images/games/tekken8.svg",
    alt: "Tekken 8",
    className: "top-[46%] right-[2%] h-20 w-24 -rotate-6 animate-float-slow hidden md:flex",
    glow: "rgba(6, 182, 212, 0.22)",
    invert: true,
  },
  {
    src: "/images/games/eafc.svg",
    alt: "EA Sports FC",
    className: "bottom-20 left-[4.5%] h-20 w-20 -rotate-6 animate-float-slow hidden lg:flex",
    glow: "rgba(16, 185, 129, 0.22)",
    invert: false,
  },
  {
    src: "/images/games/dota2.svg",
    alt: "Dota 2",
    className: "bottom-24 right-[4.5%] h-20 w-20 rotate-8 animate-float-reverse hidden lg:flex",
    glow: "rgba(239, 68, 68, 0.22)",
    invert: false,
  },
  {
    src: "/images/games/cs2.svg",
    alt: "Counter-Strike",
    className: "top-[29%] left-[10%] h-14 w-14 rotate-12 opacity-40 animate-float-slow hidden xl:flex",
    glow: "rgba(245, 158, 11, 0.18)",
    invert: false,
  },
];

export function GameBackdropLayer() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Subtle architectural perspective grid */}
      <div
        className="absolute inset-0 opacity-[0.4]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          maskImage:
            "radial-gradient(ellipse 90% 85% at 50% 45%, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0.95) 80%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 90% 85% at 50% 45%, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0.95) 80%)",
        }}
      />

      {/* Ambient luminous atmospheric light fields */}
      <div
        className="absolute -left-32 top-1/4 h-[520px] w-[520px] rounded-full blur-[150px]"
        style={{ background: "rgba(255, 70, 85, 0.08)" }}
      />
      <div
        className="absolute -right-28 top-1/4 h-[500px] w-[540px] rounded-full blur-[160px]"
        style={{ background: "rgba(168, 85, 247, 0.075)" }}
      />
      <div
        className="absolute bottom-[-160px] left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full blur-[170px]"
        style={{ background: "rgba(6, 182, 212, 0.06)" }}
      />

      {/* Floating frosted-glass tournament game logo tiles along outer flanks */}
      {FLOATING_GAMES.map((g) => (
        <div
          key={g.alt}
          className={`absolute items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.025] p-3 opacity-25 blur-[0.5px] backdrop-blur-md ${g.className}`}
          style={{
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.14), 0 0 36px -8px ${g.glow}, 0 20px 40px -16px rgba(0,0,0,0.8)`,
          }}
        >
          <img
            src={g.src}
            alt=""
            className={`h-full w-full object-contain ${g.invert ? "brightness-0 invert" : ""}`}
          />
        </div>
      ))}
    </div>
  );
}
