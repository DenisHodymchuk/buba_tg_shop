"use client";
import React, { useState } from 'react';

/** Повзунок «ваш файл → готовий виріб». */
export default function CompareCut() {
  const [cut, setCut] = useState(50);
  return (
    <div className="a3-cut" style={{ background: `linear-gradient(90deg, #dfe5e1 ${cut}%, #f0b32a ${cut}%)` }}>
      <img src="/images/store/bear.webp" alt="Надрукований ведмедик" loading="lazy" style={{ clipPath: `inset(0 0 0 ${cut}%)` }} />
      <img src="/images/store/bearwire.webp" alt="Той самий ведмедик як 3D-модель" loading="lazy" style={{ clipPath: `inset(0 ${100 - cut}% 0 0)` }} />
      <div className="a3-cut__bar" aria-hidden="true" style={{ left: `${cut}%` }}>
        <span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg></span>
      </div>
      <span className="a3-cut__cap" style={{ left: 20 }}>Ваш файл</span>
      <span className="a3-cut__cap" style={{ right: 20 }}>Готовий виріб</span>
      <input type="range" min="0" max="100" value={cut} onChange={(e) => setCut(Number(e.target.value))} aria-label="Порівняти модель і готовий виріб" />
    </div>
  );
}
