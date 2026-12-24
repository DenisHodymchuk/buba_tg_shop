"use client";
import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { photoEdge } from '@/lib/photoTone';

export function countLabel(n) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} виріб`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} вироби`;
  return `${n} виробів`;
}

/** Плитка колекції: велика кольорова назва, під нею виріб на власному тлі. */
export default function CategoryTile({ name, note, href, cover, render, accent, size = '', focus }) {
  const [edge, setEdge] = useState(null);
  const [plainLoad, setPlainLoad] = useState(false);
  const done = useRef(false);

  const onLoad = (e) => {
    if (plainLoad) { setEdge({ flat: false }); return; }
    if (done.current) return;
    done.current = true;
    const t = photoEdge(e.currentTarget);
    setEdge(t || { flat: false });
  };

  const style = { '--accent': accent };
  if (cover && edge?.flat) style.backgroundColor = edge.color;

  return (
    <Link href={href} className={`a3-tile ${size ? `a3-tile--${size}` : ''} ${cover && edge?.light ? 'is-light' : ''} ${cover && edge && !edge.flat ? 'is-photo' : ''} ${cover ? '' : 'is-render'}`} style={style}>
      {cover ? (
        <img
          key={plainLoad ? 'plain' : 'cors'}
          src={cover}
          alt=""
          loading="lazy"
          style={edge && !edge.flat ? { objectPosition: `50% ${focus ?? 70}%` } : undefined}
          crossOrigin={plainLoad ? undefined : 'anonymous'}
          onLoad={onLoad}
          onError={() => setPlainLoad(true)}
        />
      ) : (
        <img className="a3-r" src={`/images/store/${render}.webp`} alt="" loading="lazy" />
      )}
      <span className="a3-tile__head">
        <span className="a3-big a3-tile__name">{name}</span>
        {note && <span className="a3-tile__note">{note}</span>}
      </span>
      <span className="a3-tile__go" aria-hidden="true"><ArrowUpRight size={22} strokeWidth={2.5} /></span>
    </Link>
  );
}
