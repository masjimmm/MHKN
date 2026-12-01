import React from 'react';
import { motion } from 'motion/react';
import {
  BarChart3,
  CheckSquare,
  FilePlus2,
  FileStack,
  FolderOpen,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '../context/AppStore';
import type { DocumentSubTab } from '../types/qr';
import { analyzeDocumentHealth } from '../utils/documentLogic';
import { PageHeroBanner } from './PageHeroBanner';
import { DocumentFilesTab } from './documents/DocumentFilesTab';
import { SmartSearchTab } from './documents/SmartSearchTab';
import { DocumentInputTab } from './documents/DocumentInputTab';
import { ApprovalQueueTab } from './documents/ApprovalQueueTab';
import { DocumentAnalyticsTab } from './documents/DocumentAnalyticsTab';

export const DocumentManagementView: React.FC = () => {
  const { docSubTab, setDocSubTab, documents } = useAppStore();

  const pendingCount = documents.filter(
    (d) => d.stage === 'review' || d.stage === 'approval' || d.stage === 'release'
  ).length;

  const activeDocsCount = documents.filter(
    (d) => analyzeDocumentHealth(d).status === 'berlaku'
  ).length;

  const tabs: Array<{
    id: DocumentSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'files', label: 'Files (Per Unit)', icon: FolderOpen },
    { id: 'smart-search', label: 'Smart Document Search', icon: Sparkles },
    { id: 'input', label: 'Input Dokumen', icon: FilePlus2 },
    { id: 'approvals', label: 'Waiting for Approval', icon: CheckSquare, count: pendingCount },
    { id: 'analytics', label: 'Analitik & Tren', icon: BarChart3 },
  ];

  return (
    <div className="space-y-5">
      {/* Bright Frosted Glass Mayapada Hero Banner */}
      <PageHeroBanner
        eyebrow="Sistem Pengendalian Dokumen · Mayapada Hospital Kuningan (MHKN)"
        icon={<FileStack className="w-3.5 h-3.5 text-sky-100" />}
        title="Document Management"
        subtitle="Direktori dokumen terkendali per unit, pratinjau PDF in-browser, ekspor Excel (.xlsx), QR verifikasi resmi, pencarian insiden pintar, serta analitik 12 bulan."
        pills={[
          { label: 'Total Dokumen', value: documents.length },
          { label: 'Berlaku Aktif', value: activeDocsCount },
          { label: 'Antrean Approval', value: pendingCount },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setDocSubTab('input')}
            className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-white/95 hover:bg-white px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0065A4] shadow-lg shadow-[#004E82]/20 hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-4 h-4 text-[#00A63E]" />
            <span>+ Tambah Dokumen</span>
          </button>
        }
      />

      {/* Apple iOS Segmented Control Sub-Tab Bar */}
      <div
        role="tablist"
        aria-label="Sub-menu Document Management"
        className="ios-segmented flex items-center gap-1 overflow-x-auto no-scrollbar p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = docSubTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setDocSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm transition-all duration-200 whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white text-[#0065A4] font-semibold shadow-sm'
                  : 'text-slate-600 font-medium hover:text-[#0065A4] hover:bg-white/50'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#0065A4]' : 'text-slate-500'}`}
              />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-[#0065A4]/12 text-[#0065A4]'
                      : 'bg-white/75 text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Animated Tab Content Transition */}
      <motion.div
        key={docSubTab}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      >
        {docSubTab === 'files' && <DocumentFilesTab />}
        {docSubTab === 'smart-search' && <SmartSearchTab />}
        {docSubTab === 'input' && <DocumentInputTab />}
        {docSubTab === 'approvals' && <ApprovalQueueTab />}
        {docSubTab === 'analytics' && <DocumentAnalyticsTab />}
      </motion.div>
    </div>
  );
};
