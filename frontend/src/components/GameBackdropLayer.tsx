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

      {/* Ambient luminous atmospheric light fields (pure radial-gradient for 60fps) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(620px circle at 12% 32%, rgba(255, 70, 85, 0.09), transparent 65%), radial-gradient(600px circle at 88% 30%, rgba(168, 85, 247, 0.085), transparent 65%), radial-gradient(760px circle at 50% 95%, rgba(6, 182, 212, 0.07), transparent 65%)",
        }}
      />

      {/* Floating game logo tiles along outer flanks (no expensive backdrop-blur) */}
      {FLOATING_GAMES.map((g) => (
        <div
          key={g.alt}
          className={`absolute items-center justify-center rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3 opacity-22 ${g.className}`}
          style={{
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 16px 32px -14px rgba(0,0,0,0.7)`,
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
