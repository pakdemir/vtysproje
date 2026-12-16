import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Breadcrumbs } from './Breadcrumbs';
import {
  LogOut,
  User,
  Database,
  Menu,
  ChevronDown,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

export const Navbar = ({ onToggleSidebar }) => {
  const {
    user,
    displayName,
    roleLabel,
    userInitials,
    logout,
    healthStatus,
    activeDonemLabel,
    isAdmin
  } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="navbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        {/* Mobil Menü Butonu */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="btn btn-ghost btn-xs"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          title="Menüyü Aç/Kapat"
        >
          <Menu size={18} />
        </button>

        {/* Ekmek Kırıntısı (Breadcrumbs) */}
        <Breadcrumbs />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        {/* Aktif Dönem Rozeti (Tek kaynaktan beslenir) */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 10px',
          backgroundColor: '#F1F5F9',
          borderRadius: 'var(--radius-full)',
          border: '1px solid #E2E8F0',
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--text-heading)'
        }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--brand)' }}></span>
          <span>{activeDonemLabel} Dönemi</span>
        </div>

        {/* Veritabanı Sağlık Rozeti (Yalnızca Admin rolüne görünür) */}
        {isAdmin && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: 'var(--radius-full)',
            fontSize: '12px',
            fontWeight: 500,
            backgroundColor: healthStatus.sqlServerErisilebilir ? '#ECFDF5' : '#FEF2F2',
            border: `1px solid ${healthStatus.sqlServerErisilebilir ? '#A7F3D0' : '#FECACA'}`,
            color: healthStatus.sqlServerErisilebilir ? '#065F46' : '#991B1B'
          }}>
            <span style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: healthStatus.sqlServerErisilebilir ? '#059669' : '#DC2626',
              boxShadow: healthStatus.sqlServerErisilebilir ? '0 0 0 2px rgba(5, 150, 105, 0.2)' : 'none'
            }}></span>
            <span>{healthStatus.sqlServerErisilebilir ? 'SQL Server Aktif' : 'Bağlantı Bekleniyor'}</span>
          </div>
        )}

        {/* Kullanıcı Profili ve Menüsü */}
        {user && (
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              className="btn btn-ghost"
              style={{ padding: '4px 8px', height: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: 'var(--brand)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 600,
                fontSize: '13px'
              }}>
                {userInitials}
              </div>
              <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                  {displayName}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {roleLabel}
                </div>
              </div>
              <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
            </button>

            {/* Profil Açılır Menüsü */}
            {userMenuOpen && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 30 }}
                  onClick={() => setUserMenuOpen(false)}
                />
                <div style={{
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  marginTop: '8px',
                  width: '220px',
                  backgroundColor: 'var(--surface)',
                  borderRadius: 'var(--radius-lg)',
                  boxShadow: 'var(--shadow-lg)',
                  border: '1px solid var(--border)',
                  padding: '6px',
                  zIndex: 35
                }}>
                  <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', marginBottom: '4px' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Oturum Açan:</div>
                    <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-heading)' }}>
                      {displayName}
                    </div>
                    <span className={`badge ${isAdmin ? 'badge-danger' : 'badge-neutral'}`} style={{ marginTop: '4px', fontSize: '10.5px' }}>
                      {roleLabel}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                    className="btn btn-ghost"
                    style={{
                      width: '100%',
                      justifyContent: 'flex-start',
                      color: 'var(--danger)',
                      fontSize: '13px',
                      padding: '8px 12px'
                    }}
                  >
                    <LogOut size={15} />
                    <span>Güvenli Çıkış</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
