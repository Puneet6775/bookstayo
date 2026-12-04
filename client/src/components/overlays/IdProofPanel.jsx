import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { showToast } from '../common/Toast';

const proofKinds = ['Aadhaar', 'PAN', 'Passport', 'Driving licence', 'Voter ID', 'Other'];

export function IdProofPanel({ bookingId, arrived }) {
  const [proofs, setProofs] = useState({ documents: [], profile: [], customer: [] });
  const [proofKind, setProofKind] = useState('Aadhaar');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!bookingId) return;
    let cancel = false;
    api.bookingIdProofs(bookingId).then((result) => { if (!cancel) setProofs(result || {}); }).catch(() => {});
    return () => { cancel = true; };
  }, [bookingId, arrived]);

  async function uploadProof(file) {
    setUploading(true);
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error('The ID file must be under 4 MB.');
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const name = file.name.toLowerCase();
      const mime = file.type || (name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const result = await api.uploadBookingIdProof(bookingId, { kind: proofKind, fileName: file.name, mime, data });
      setProofs(result);
      showToast.success(`${proofKind} saved on this guest's customer record.`);
    } catch (error) {
      showToast.error(error.message || 'The ID file could not be saved.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ID proof</h4>
      <p className="mt-1 text-xs text-slate-500">An ID the guest already keeps on their profile counts for this arrival. After check-in, a file uploaded here is saved on the guest's customer record.</p>
      {proofs.documents?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {proofs.documents.map((document) => (
            <li key={`${document.kind}-${document.number}`} className="text-sm text-slate-800">
              <span className="font-semibold">{document.kind}</span> · {document.number}{document.nameOnDocument ? ` · ${document.nameOnDocument}` : ''}
              <span className="text-xs text-slate-500"> · On the guest profile</span>
            </li>
          ))}
        </ul>
      )}
      {proofs.profile?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {proofs.profile.map((proof) => (
            <li key={proof.id}>
              <button type="button" className="text-sm font-semibold text-lime-700" onClick={() => api.openIdProof(proof.id).catch((error) => showToast.error(error.message))}>{proof.kind} · {proof.fileName}</button>
              <span className="text-xs text-slate-500"> · On the guest profile</span>
            </li>
          ))}
        </ul>
      )}
      {proofs.customer?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {proofs.customer.map((proof) => (
            <li key={proof.id}>
              <button type="button" className="text-sm font-semibold text-lime-700" onClick={() => api.openIdProof(proof.id).catch((error) => showToast.error(error.message))}>{proof.kind} · {proof.fileName}</button>
              <span className="text-xs text-slate-500"> · Saved on customer details</span>
            </li>
          ))}
        </ul>
      )}
      {!proofs.documents?.length && !proofs.profile?.length && !proofs.customer?.length && <p className="mt-2 text-xs text-slate-500">No ID on file yet.</p>}
      {arrived ? (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-slate-600">
            ID type
            <select value={proofKind} onChange={(event) => setProofKind(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm">
              {proofKinds.map((kind) => <option key={kind}>{kind}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Upload from this desk
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={uploading} className="mt-1 block text-sm" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) uploadProof(file); }} />
          </label>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">Record check-in, then upload the ID shown at the desk.</p>
      )}
    </div>
  );
}
