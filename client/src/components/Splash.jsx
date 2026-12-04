import { useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '../lib/motion';

// Plays on every full page load: a QR-style grid assembles, then lifts away.
const N = 9;
export default function Splash({ onDone }) {
  const reduced = useReducedMotion();
  const cells = useMemo(() => {
    let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: N * N }, (_, i) => {
      const x = i % N, y = Math.floor(i / N);
      const finder = (x < 3 && y < 3) || (x > N - 4 && y < 3) || (x < 3 && y > N - 4);
      return { on: finder || rnd() > 0.5, finder, d: rnd() * 0.7 };
    });
  }, []);

  useEffect(() => { const t = setTimeout(onDone, reduced ? 300 : 2100); return () => clearTimeout(t); }, [onDone, reduced]);

  return (
    <motion.div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#12202b]" exit={{ opacity: 0, scale: 1.15 }} transition={{ duration: 0.55, ease: 'easeInOut' }} aria-label="Loading MaintainIQ" role="status">
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${N}, 1fr)` }}>
        {cells.map((c, i) => (
          <motion.span key={i} className="h-3.5 w-3.5 rounded-[3px] sm:h-4 sm:w-4"
            style={{ background: c.finder ? '#f4bb3c' : c.on ? '#2dbeaf' : 'transparent' }}
            initial={{ scale: 0, opacity: 0 }} animate={{ scale: c.on ? 1 : 0, opacity: c.on ? 1 : 0 }}
            transition={{ delay: reduced ? 0 : c.d, duration: 0.35 }} />
        ))}
      </div>
      <motion.p className="mt-8 font-display text-2xl font-extrabold text-[#eef1ec]" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.9 }}>
        MaintainIQ
      </motion.p>
      <motion.p className="mt-1 text-sm text-[#91a2ac]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1.2 }}>
        Scan. Report. Diagnose. Maintain.
      </motion.p>
    </motion.div>
  );
}
