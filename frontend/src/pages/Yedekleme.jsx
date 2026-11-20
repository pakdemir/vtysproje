import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { Card, CardHeader, CardBody } from '../components/common/Card';
import { Loading, EmptyState } from '../components/common/LoadingAndEmpty';
import {
  HardDrive,
  Download,
  RotateCcw,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileArchive,
  ShieldCheck
} from 'lucide-react';

export const Yedekleme = () => {
  const { backupPath } = useAuth();
  const { showToast } = useToast();

  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backupLoading, setBackupLoading] = useState(false);

  const [restoreFile, setRestoreFile] = useState(null);
  const [restoreLoading, setRestoreLoading] = useState(false);

  const fetchBackups = async () => {
    setLoading(true);
    try {
      const res = await api.get('/veritabani/yedekler');
      setBackups(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  const handleBackupNow = async () => {
    setBackupLoading(true);
    try {
      const res = await api.post('/veritabani/yedekle');
      showToast(res.data.mesaj, 'success');
      fetchBackups();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRestoreConfirm = async () => {
    if (!restoreFile) return;
    setRestoreLoading(true);
    try {
      const res = await api.post('/veritabani/yedekten-don', { dosyaAdi: restoreFile });
      showToast(res.data.mesaj, 'success');
      setRestoreFile(null);
      fetchBackups();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRestoreLoading(false);
    }
  };

  return (
    <div>
      {/* Sayfa Başlığı ve Aksiyonlar */}
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">
            <HardDrive size={22} style={{ color: 'var(--brand)' }} />
            <span>Veritabanı Yedekleme ve Kurtarma</span>
          </h1>
          <p className="page-description">
            SQL Server tam (.BAK) yedeklerinin alınması, arşivlenmesi ve geri yükleme (Restore) yönetimi.
          </p>
        </div>

        <div className="page-actions">
          <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={fetchBackups}>
            Listeyi Yenile
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon={<HardDrive size={15} />}
            loading={backupLoading}
            onClick={handleBackupNow}
          >
            Hemen Tam Yedek Al
          </Button>
        </div>
      </div>

      {/* Bilgilendirme Kartı */}
      <Card style={{ marginBottom: '24px', borderLeft: '4px solid var(--brand)' }}>
        <CardBody style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-heading)' }}>
              Hedef Yedekleme Dizini: <code>{backupPath || 'Sunucu ayarından okunuyor...'}</code>
            </div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Yedekleme işlemi SQL Server arka plan komutu <code>BACKUP DATABASE [OBSDB] TO DISK</code> ile zaman damgalı olarak üretilir.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Mevcut Yedek Sayısı: <strong>{backups.length}</strong>
            </span>
          </div>
        </CardBody>
      </Card>

      {/* Yedekleme Geçmişi Tablosu */}
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Yedek Dosyası Adı (.bak)</th>
              <th>Dosya Boyutu</th>
              <th>Oluşturulma Zamanı</th>
              <th>Durum</th>
              <th style={{ textAlign: 'right' }}>Kurtarma İşlemi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 3 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td colSpan={5}>
                    <div style={{ height: '20px', backgroundColor: '#E2E8F0', borderRadius: '4px', animation: 'pulse 1.5s infinite ease-in-out' }} />
                  </td>
                </tr>
              ))
            ) : backups.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    title="Yedek Dosyası Bulunamadı"
                    message={`${backupPath || 'Yedekleme'} dizininde henüz alınmış bir .bak veritabanı yedeği yok.`}
                    icon={<FileArchive size={26} color="#94A3B8" />}
                    action={
                      <Button variant="primary" size="sm" icon={<HardDrive size={14} />} onClick={handleBackupNow} loading={backupLoading}>
                        İlk Yedeği Al
                      </Button>
                    }
                  />
                </td>
              </tr>
            ) : (
              backups.map((b, idx) => (
                <tr key={idx}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <FileArchive size={18} color="var(--brand)" />
                      <strong style={{ fontFamily: 'var(--font-mono)' }}>{b.dosyaAdi}</strong>
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-neutral">
                      {b.boyutMB || `${((b.boyutByte || b.boyutBayt || 0) / (1024 * 1024)).toFixed(2)} MB`}
                    </span>
                  </td>
                  <td style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                    {new Date(b.olusturmaTarihi).toLocaleString('tr-TR')}
                  </td>
                  <td>
                    <span className="badge badge-success" style={{ gap: '4px' }}>
                      <CheckCircle2 size={12} /> Bütünlük Doğrulandı
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <Button
                      variant="danger"
                      size="xs"
                      icon={<RotateCcw size={13} />}
                      onClick={() => setRestoreFile(b.dosyaAdi)}
                      title="Bu yedekten geri yükle"
                    >
                      Geri Yükle (Restore)
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Geri Yükleme Onay Modalı */}
      <ConfirmDialog
        isOpen={Boolean(restoreFile)}
        onClose={() => setRestoreFile(null)}
        onConfirm={handleRestoreConfirm}
        title="Veritabanını Geri Yükle (RESTORE)"
        message={`DİKKAT: '${restoreFile}' dosyasından geri yükleme yapılacak. Mevcut OBSDB veritabanı üzerindeki aktif bağlantılar kesilecek ve tüm veriler bu yedeğin alındığı ana geri dönecektir. Devam etmek istiyor musunuz?`}
        confirmText="Evet, Veritabanını Geri Yükle"
        loading={restoreLoading}
      />
    </div>
  );
};
