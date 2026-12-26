import React from 'react';
import { X, Shield, FileText, Lock } from 'lucide-react';

interface LegalDocsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LegalDocsModal: React.FC<LegalDocsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="legal-docs-title" className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div 
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200"
      >
        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary via-orange-400 to-primary"></div>
        
        <div className="flex items-center justify-between p-6 border-b border-zinc-800/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Shield size={22} className="stroke-2" />
            </div>
            <div>
              <h2 id="legal-docs-title" className="text-xl font-bold font-headline text-white tracking-tight">Legal & Privacy (POPIA)</h2>
              <p className="text-xs font-medium text-zinc-400 mt-0.5">Draft · Awaiting South African legal review</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            aria-label="Close legal information"
            className="p-2 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto space-y-8 flex-1 text-zinc-300 styled-scrollbars font-body">
          
          {/* Privacy Policy (POPIA) */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-zinc-800/50">
              <Lock size={18} className="text-primary" />
              <h3 className="text-lg font-bold text-white uppercase tracking-wider">Privacy information — Draft</h3>
            </div>
            <p className="text-sm leading-relaxed">
              <strong>Purpose</strong><br/>
              LocalEats helps people find nearby food shops and browse menus. Pickup only, with pay at the shop when ordering is available.
            </p>
            <p className="text-sm leading-relaxed">
              <strong>Information used by the app</strong><br/>
              Merchant accounts use sign-in and contact information, shop profiles, menu details and shop location. Customer pickup orders, when enabled, include contact details, selected items, totals and pickup status. Customer location permission helps check pickup eligibility. Browsing does not require GPS.
            </p>
            <p className="text-sm leading-relaxed">
              <strong>Why information is used</strong><br/>
              To verify account and shop access, display menus, check pickup availability, manage orders and show payment and collection status. Notifications depend on device permission and registration. Cloud authentication, data and notification services support these functions.
            </p>
            <p className="text-sm leading-relaxed">
              <strong>Information choices</strong><br/>
              Permissions and optional preferences can be reviewed in the app or device settings. Some preferences and drafts are stored on the device. Access and security controls are designed to protect account-scoped data; this summary is not a guarantee of confidentiality or an audit of all service providers.
            </p>
          </section>

          {/* Draft operating terms */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-zinc-800/50 mt-8">
              <FileText size={18} className="text-orange-400" />
              <h3 className="text-lg font-bold text-white uppercase tracking-wider">Operating terms — Draft</h3>
            </div>
            <p className="text-sm leading-relaxed">
              <strong>Shop and menu details</strong><br/>
              Merchants should keep shop details, menu prices and availability accurate. Only use editing tools that have confirmed saving. Review any marketing draft before sharing it.
            </p>
            <p className="text-sm leading-relaxed">
              <strong>Pickup and payment</strong><br/>
              When ordering is enabled, customers collect their food at the shop and pay there by cash or physical card machine where offered. LocalEats does not activate online payment or delivery in this pickup workflow. Payment and collection are separate confirmations.
            </p>
            <p className="text-sm leading-relaxed">
              <strong>Availability and support</strong><br/>
              An app preview or an unconfirmed action does not establish a successful order. If an action fails, use the available recovery controls and check the confirmed status before repeating it.
            </p>
          </section>

          {/* Final Acknowledgment */}
          <div className="bg-primary/5 border border-primary/20 p-4 rounded-xl mt-8">
            <p className="text-xs text-primary/80 leading-relaxed font-medium">
              Draft information only. A qualified South African attorney must review the final terms and privacy notice, including responsibilities, data retention, service providers, privacy requests and verified contact details, before release. This is not a statement of legal compliance or acceptance.
            </p>
          </div>
          
        </div>
        
        <div className="p-4 border-t border-zinc-800/80 bg-zinc-950/80 backdrop-blur flex justify-end">
          <button 
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-white text-zinc-950 font-bold text-sm hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
