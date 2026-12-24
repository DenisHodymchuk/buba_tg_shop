"use client";
import React from 'react';
import Link from 'next/link';
import { linkHref } from '@/lib/siteContent';

/** Кнопка чи плитка, куди веде посилання з адмінки. Один обраний товар одразу відкриває свою картку. */
export default function SiteLink({ link, title = '', products, onProduct, children, ...rest }) {
  const only = link?.type === 'products' && link.products?.length === 1 && onProduct
    ? products?.find((p) => String(p.id) === String(link.products[0]))
    : null;
  if (only) return <button type="button" onClick={() => onProduct(only)} {...rest}>{children}</button>;
  const href = linkHref(link, title);
  if (/^https?:/i.test(href)) return <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
  return <Link href={href} {...rest}>{children}</Link>;
}
