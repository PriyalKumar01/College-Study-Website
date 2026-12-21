/**
 * Subtle multi-wave layered background shared across inner website pages
 * (excluded on the Home page `/`).
 */
export const PageWaveBackground = () => {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle architectural grid tint */}
      <div
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #0f2744 1px, transparent 1px), linear-gradient(to bottom, #0f2744 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Upper layered waves */}
      <svg
        className="absolute top-0 left-0 w-full h-[320px] sm:h-[360px]"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
      >
        <path
          fill="currentColor"
          className="text-[#0F2744]/[0.07] dark:text-blue-500/[0.11]"
          d="M0,128L60,144C120,160,240,192,360,197.3C480,203,600,181,720,154.7C840,128,960,96,1080,106.7C1200,117,1320,171,1380,197.3L1440,224L1440,0L1380,0C1320,0,1200,0,1080,0C960,0,840,0,720,0C600,0,480,0,360,0C240,0,120,0,60,0L0,0Z"
        />
        <path
          fill="currentColor"
          className="text-[#2563EB]/[0.09] dark:text-indigo-500/[0.12]"
          d="M0,64L48,96C96,128,192,192,288,186.7C384,181,480,107,576,90.7C672,75,768,117,864,149.3C960,181,1056,203,1152,186.7C1248,171,1344,117,1392,90.7L1440,64L1440,0L1392,0C1344,0,1248,0,1152,0C1056,0,960,0,864,0C768,0,672,0,576,0C480,0,384,0,288,0C192,0,96,0,48,0L0,0Z"
        />
        <path
          fill="currentColor"
          className="text-[#0284C7]/[0.06] dark:text-sky-400/[0.07]"
          d="M0,192L80,170.7C160,149,320,107,480,112C640,117,800,171,960,181.3C1120,192,1280,160,1360,144L1440,128L1440,0L1360,0C1280,0,1120,0,960,0C800,0,640,0,480,0C320,0,160,0,80,0L0,0Z"
        />
      </svg>

      {/* Lower layered waves */}
      <svg
        className="absolute bottom-0 left-0 w-full h-[210px]"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
      >
        <path
          fill="currentColor"
          className="text-[#0F2744]/[0.05] dark:text-indigo-600/[0.09]"
          d="M0,96L80,112C160,128,320,160,480,154.7C640,149,800,107,960,96C1120,85,1280,107,1360,117.3L1440,128L1440,220L0,220Z"
        />
        <path
          fill="currentColor"
          className="text-[#2563EB]/[0.05] dark:text-sky-500/[0.07]"
          d="M0,160L60,144C120,128,240,96,360,106.7C480,117,600,171,720,176C840,181,960,139,1080,122.7C1200,107,1320,117,1380,122.7L1440,128L1440,220L0,220Z"
        />
      </svg>
    </div>
  );
};

export default PageWaveBackground;
