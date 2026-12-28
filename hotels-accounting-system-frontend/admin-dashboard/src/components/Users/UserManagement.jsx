import React, { useEffect, useState } from 'react';
import axios from 'axios';
import AddUserForm from './AddUserForm';
import ChangePasswordModal from './ChangePasswordModal';
import { motion } from 'framer-motion';
import { Edit, Trash2, KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';

function UserManagement() {
    const { t } = useTranslation("users");
    const [users, setUsers] = useState([]);
    const [editUser, setEditUser] = useState(null);
    const [passwordUser, setPasswordUser] = useState(null);
    const [userToDelete, setUserToDelete] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        try {
            axios.defaults.headers.common['Authorization'] = `Bearer ${localStorage.getItem('token')}`;
            const response = await axios.get('http://127.0.0.1:8000/api/users');
            setUsers(response.data);
        } catch (error) {
            console.error('Failed to load users:', error);
        }
    };

    const handleUserAdded = (newUser, isEdit = false) => {
        if (isEdit) {
            setUsers((prevUsers) =>
                prevUsers.map((user) => (user.id === newUser.id ? newUser : user))
            );
        } else {
            setUsers((prevUsers) => [...prevUsers, newUser]);
        }
        setEditUser(null);
    };

    const openDeleteModal = (user) => {
        setError('');
        setUserToDelete(user);
    };

    const handleDelete = async () => {
        if (!userToDelete) return;
        setIsDeleting(true);

        try {
            await axios.delete(`http://127.0.0.1:8000/api/users/${userToDelete.id}`);
            setUsers((prevUsers) => prevUsers.filter((user) => user.id !== userToDelete.id));
            if (editUser?.id === userToDelete.id) setEditUser(null);
            setUserToDelete(null);
        } catch (error) {
            console.error('Failed to delete user:', error.response || error);
            setError(error.response?.data?.message || 'Failed to delete user.');
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="container mx-auto p-6">
            <AddUserForm onUserAdded={handleUserAdded} editUser={editUser} />
            <div className="flex flex-wrap">
                {users.map((user) => (
                    <motion.div
                        key={user.id}
                        className='bg-gray-800 bg-opacity-50 backdrop-blur-md shadow-lg overflow-hidden rounded-xl border border-gray-700 max-w-xs m-10 flex flex-col'
                        whileHover={{ y: -5, boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)" }}
                    >
                        <div className='p-4 h-32'>
                            <h2 className='text-lg font-medium text-gray-100'>{t("UserInformation")}</h2>
                            <p className='text-sm text-gray-400'>{t("Name")}: {user.name}</p>
                            <p className='text-sm text-gray-400'>{t("Email")}: {user.email}</p>
                            <p className='text-sm text-gray-400'>{t("Role")}: {user.role}</p>
                        </div>
                        <div className='flex justify-end gap-4 px-4 pb-4' style={{ direction: 'ltr' }}>
                            <button type="button" onClick={() => setEditUser(user)}
                                className='text-indigo-400 hover:text-indigo-300' aria-label="Edit user">
                                <Edit size={18} />
                            </button>
                            <button type="button" onClick={() => setPasswordUser(user)}
                                className='text-yellow-400 hover:text-yellow-300' aria-label="Change password">
                                <KeyRound size={18} />
                            </button>
                            <button type="button" onClick={() => openDeleteModal(user)}
                                className='text-red-500 hover:text-red-400' aria-label="Delete user">
                                <Trash2 size={18} />
                            </button>
                        </div>
                    </motion.div>
                ))}
            </div>

            {passwordUser && (
                <ChangePasswordModal user={passwordUser} onClose={() => setPasswordUser(null)} />
            )}

            {userToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
                    <div className="bg-gray-800 p-6 rounded-lg w-full max-w-md mx-4">
                        <h3 className="text-xl text-white mb-2">{t("DeleteConfirmation")}</h3>
                        <p className="text-gray-400 mb-4">{userToDelete.name}</p>
                        {userToDelete.role?.toLowerCase() === 'admin' && (
                            <p className="text-yellow-400 border border-yellow-600 rounded p-3 mb-4">
                                {t("AdminDeleteWarning", "Warning: you are about to delete an admin account.")}
                            </p>
                        )}
                        {error && <p className="text-red-500 mb-4">{error}</p>}
                        <div className="flex justify-end gap-4">
                            <button type="button" onClick={() => setUserToDelete(null)} disabled={isDeleting}
                                className="bg-gray-600 text-white px-4 py-2 rounded disabled:opacity-50">
                                {t("cancel")}
                            </button>
                            <button type="button" onClick={handleDelete} disabled={isDeleting}
                                className="bg-red-600 text-white px-4 py-2 rounded disabled:opacity-50">
                                {t("delete")}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default UserManagement;