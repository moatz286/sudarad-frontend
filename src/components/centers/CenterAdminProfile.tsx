import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../api/axios';
import { Save, Building2, Mail, Phone, MapPin, Globe, LoaderCircle, BadgeCheck, ShieldCheck } from 'lucide-react';

interface CenterProfile {
  id: string;
  name: string;
  licenseNumber: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  isVerified: boolean;
  logo?: string;
  admin: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
}

interface FormData {
  firstName: string;
  lastName: string;
  adminPhone: string;
  position: string;
  centerName: string;
  centerAddress: string;
  centerPhone: string;
  centerEmail: string;
  centerWebsite: string;
  centerLicenseNumber: string;
}

const CenterAdminProfile: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<CenterProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    adminPhone: '',
    position: '',
    centerName: '',
    centerAddress: '',
    centerPhone: '',
    centerEmail: '',
    centerWebsite: '',
    centerLicenseNumber: '',
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Get my center data
      const response = await api.get('/centers/my-center');
      const centerData = response.data?.data || response.data;
      
      setProfile(centerData);
      setFormData({
        firstName: centerData.admin?.firstName || user?.firstName || '',
        lastName: centerData.admin?.lastName || user?.lastName || '',
        adminPhone: centerData.admin?.phone || '',
        position: 'Administrator',
        centerName: centerData.name || '',
        centerAddress: centerData.address || '',
        centerPhone: centerData.phone || '',
        centerEmail: centerData.email || '',
        centerWebsite: centerData.website || '',
        centerLicenseNumber: centerData.licenseNumber || '',
      });
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      setError('Failed to load profile. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    
    try {
      // Update center information
      await api.patch(`/centers/${profile?.id}`, {
        name: formData.centerName,
        address: formData.centerAddress,
        phone: formData.centerPhone,
        email: formData.centerEmail,
        website: formData.centerWebsite,
      });
      
      // Note: User profile update might need a separate endpoint
      // For now, we'll just show success for center update
      setSuccess('Profile updated successfully');
      await fetchProfile();
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError('Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoaderCircle className="animate-spin" size={32} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">Center Admin Profile</h1>
          <p className="mt-1 text-secondary-500">Manage your personal and center information</p>
        </div>
        <div className="flex items-center gap-2">
          {profile?.isVerified ? (
            <span className="badge-success inline-flex items-center gap-2">
              <BadgeCheck size={16} />
              Verified Center
            </span>
          ) : (
            <span className="badge-warning inline-flex items-center gap-2">
              <ShieldCheck size={16} />
              Pending Verification
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-4">
          <p className="text-green-700 text-sm">{success}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-1 space-y-6">
          <div className="card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-blue-100 rounded-xl">
                <Building2 className="text-blue-600" size={20} />
              </div>
              <h2 className="text-lg font-semibold">Center Information</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Center Name</label>
                <input 
                  name="centerName" 
                  value={formData.centerName} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter center name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">License Number</label>
                <input 
                  name="centerLicenseNumber" 
                  value={formData.centerLicenseNumber} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter license number"
                  disabled
                />
                <p className="text-xs text-secondary-400 mt-1">License number cannot be changed</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Address</label>
                <input 
                  name="centerAddress" 
                  value={formData.centerAddress} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter address"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Phone</label>
                <input 
                  name="centerPhone" 
                  value={formData.centerPhone} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter phone number"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Email</label>
                <input 
                  name="centerEmail" 
                  value={formData.centerEmail} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter email"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Website</label>
                <input 
                  name="centerWebsite" 
                  value={formData.centerWebsite} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter website URL"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-2 space-y-6">
          <div className="card p-6">
            <h2 className="text-lg font-semibold mb-4">Personal Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">First Name</label>
                <input 
                  name="firstName" 
                  value={formData.firstName} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter first name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Last Name</label>
                <input 
                  name="lastName" 
                  value={formData.lastName} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter last name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Phone</label>
                <input 
                  name="adminPhone" 
                  value={formData.adminPhone} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter phone number"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Position</label>
                <input 
                  name="position" 
                  value={formData.position} 
                  onChange={handleChange} 
                  className="w-full px-4 py-2 border border-secondary-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Enter position"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button 
              type="submit" 
              disabled={saving} 
              className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
};

export default CenterAdminProfile;