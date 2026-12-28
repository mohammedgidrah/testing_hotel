import React, { useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';

const inputClass =
    'w-full bg-gray-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500';

function ChangePasswordModal({ user, onClose }) {
    const { t } = useTranslation('users');
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [error, setError] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (password.length < 8) {
            setError(t('PasswordTooShort'));
            return;
        }
        if (password !== confirmation) {
            setError(t('PasswordMismatch'));
            return;
        }

        setIsSaving(true);
        try {
            await axios.put(`http://127.0.0.1:8000/api/users/${user.id}`, {
                password,
                password_confirmation: confirmation,
            });
            onClose();
        } catch (error) {
            console.error('Failed to change password:', error.response || error);
            setError(error.response?.data?.message || 'Failed to change password.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
            <form onSubmit={handleSubmit} className="bg-gray-800 p-6 rounded-lg w-full max-w-md mx-4 space-y-4">
                <h3 className="text-xl text-white">{t('ChangePassword')}</h3>
                <p className="text-gray-400">{user.name}</p>
                {error && <p className="text-red-500">{error}</p>}

                <input
                    type="password"
                    placeholder={t('NewPassword')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className={inputClass}
                />
                <input
                    type="password"
                    placeholder={t('ConfirmPassword')}
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    autoComplete="new-password"
                    className={inputClass}
                />

                <div className="flex justify-end gap-4">
                    <button type="button" onClick={onClose} disabled={isSaving}
                        className="bg-gray-600 text-white px-4 py-2 rounded disabled:opacity-50">
                        {t('cancel')}
                    </button>
                    <button type="submit" disabled={isSaving}
                        className="bg-indigo-500 text-white px-4 py-2 rounded disabled:opacity-50">
                        {t('save')}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default ChangePasswordModal;