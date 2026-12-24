"use client";
import React from 'react';
import Link from 'next/link';
import StoreShell from '@/components/StoreShell';
import { AdvantagesAndDelivery } from '@/components/StoreSections';
import { Truck, ArrowRight } from 'lucide-react';

export default function DeliveryPage() {
  return (
    <StoreShell>
      {({ isMobile }) => (
        <>
          <section style={{
            maxWidth: 1360,
            margin: '0 auto',
            padding: isMobile ? '16px 12px 0' : '26px 20px 0'
          }}>
            <div style={{
              background: '#fbfcfa',
              borderRadius: 18,
              border: '1px solid rgba(22, 26, 23, 0.136)',
              padding: isMobile ? '18px 16px' : '26px 30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14
            }}>
              <div>
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#161a17',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  marginBottom: 6
                }}>
                  <Truck size={13} />
                  <span>Умови сервісу</span>
                </div>
                <h1 style={{ fontSize: isMobile ? 42 : 59, fontWeight: 800, color: '#161a17', margin: 0, letterSpacing: '-0.02em' }}>
                  Доставка, оплата та гарантія якості
                </h1>
                <p style={{ fontSize: 14, color: '#4d554f', margin: '6px 0 0', maxWidth: 640 }}>
                  Відправляємо Новою Поштою та Укрпоштою по всій Україні (за тарифами перевізника) та за кордон. При замовленні понад 3 000 ₴ — доставка по Україні безкоштовна!
                </p>
              </div>

              <Link
                href="/catalog"
                style={{
                  height: 40,
                  padding: '0 16px',
                  borderRadius: 10,
                  background: '#161a17',
                  color: '#f2f4f1',
                  fontSize: 14,
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <span>До каталогу</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </section>

          <AdvantagesAndDelivery isMobile={isMobile} />
        </>
      )}
    </StoreShell>
  );
}
