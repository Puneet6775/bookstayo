import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Select } from '../common/Select';

export function NewAdminModal({ isOpen, onClose, onSubmit, hotels = [] }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    hotelId: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const hotel = hotels.find(h => String(h.hotelId) === String(form.hotelId));
      await onSubmit({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        hotelId: form.hotelId ? Number(form.hotelId) : null,
        hotelName: hotel?.name || ''
      });
      setForm({ name: '', email: '', password: '', phone: '', hotelId: '' });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create admin');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Admin"
      subtitle="Superadmin can add a hotel admin and assign a property"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-100 rounded-xl">{error}</div>
        )}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Full name</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Assign hotel</label>
          <Select
            value={form.hotelId}
            onChange={(val) => setForm({ ...form, hotelId: val })}
            placeholder="Unassigned"
            options={[
              { value: "", label: "Unassigned" },
              ...hotels.map((hotel) => ({
                value: hotel.hotelId,
                label: hotel.name,
                subtext: hotel.location || hotel.code
              }))
            ]}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create Admin'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
