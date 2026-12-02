import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
    getAllSLAPolicies,
    createSLAPolicy,
    updateSLAPolicy,
    deleteSLAPolicy,
    toggleSLAActivation
} from '../api/slaApi';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/common/Button';
import Layout from '../components/common/Layout';
import SLAList from '../components/sla/SLAList';
import SLAForm from '../components/sla/SLAForm';
import { FaPlus, FaShieldAlt } from 'react-icons/fa';
import './SLAConfigPage.css';

const SLAConfigPage = () => {
    const { hasRole } = useAuth();
    const isAdmin = hasRole('ADMIN');

    const [viewMode, setViewMode] = useState('LIST'); // LIST, CREATE, EDIT
    const [slaPolicies, setSlaPolicies] = useState([]);
    const [selectedPolicy, setSelectedPolicy] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadPolicies();
    }, []);

    const loadPolicies = async () => {
        try {
            setLoading(true);
            const data = await getAllSLAPolicies();
            const policies = data.slaRules || data; // Handle both wrapper/no-wrapper responses
            setSlaPolicies(Array.isArray(policies) ? policies : []);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load SLA policies');
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = () => {
        setSelectedPolicy(null);
        setViewMode('CREATE');
    };

    const handleEdit = (policy) => {
        setSelectedPolicy(policy);
        setViewMode('EDIT');
    };

    const handleSave = async (formData) => {
        try {
            setLoading(true);
            if (viewMode === 'EDIT' && selectedPolicy) {
                await updateSLAPolicy(selectedPolicy._id, formData);
                toast.success('SLA Policy updated');
            } else {
                await createSLAPolicy(formData);
                toast.success('SLA Policy created');
            }
            setViewMode('LIST');
            loadPolicies();
        } catch (err) {
            console.error('SLA Save Error:', err);
            const msg = err.response?.data?.message || err.message || 'Failed to save SLA policy';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this SLA policy?')) return;
        try {
            await deleteSLAPolicy(id);
            toast.success('SLA Policy deleted');
            loadPolicies();
        } catch (err) {
            toast.error('Failed to delete policy');
        }
    };

    const handleToggleStatus = async (policy) => {
        try {
            await toggleSLAActivation(policy._id, !policy.isActive);
            toast.success(`Policy ${!policy.isActive ? 'activated' : 'deactivated'}`);
            loadPolicies();
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update status';
            toast.error(msg);
        }
    };

    if (!isAdmin) {
        return (
            <Layout>
                <div className="min-h-[600px] flex items-center justify-center bg-primary">
                    <div className="text-center p-8 card max-w-md mx-auto">
                        <FaShieldAlt className="mx-auto text-4xl mb-4 text-primary-color" />
                        <h2 className="text-xl font-bold text-primary mb-2">Access Restricted</h2>
                        <p className="text-secondary">Only Administrators can manage SLA Policies.</p>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="sla-config-page min-h-screen bg-transparent">
                {/* Header Section - Only show in LIST mode */}
                {viewMode === 'LIST' && (
                    <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' }}>
                        <div>
                            <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', fontSize: '1.8rem' }}>
                                <FaShieldAlt style={{ marginRight: '12px', color: 'var(--primary-color)' }} size={24} />
                                SLA Policies
                            </h1>
                            <p className="page-description" style={{ marginTop: '8px', maxWidth: '640px' }}>
                                Define response and resolution rules that govern how incidents are handled across the system.
                            </p>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '14px', flexWrap: 'wrap' }}>
                                <span className="sla-badge-cyan">
                                    Admin Only
                                </span>
                                <span className="sla-badge-cyan">
                                    Applied Automatically
                                </span>
                                <span className="sla-badge-cyan">
                                    Priority-Based Matching
                                </span>
                            </div>
                        </div>
                        <div className="new-policy-btn-wrapper" style={{ flexShrink: 0 }}>
                            <Button
                                variant="primary"
                                onClick={handleCreate}
                                className="whitespace-nowrap new-policy-btn"
                            >
                                <FaPlus className="new-policy-icon" />New Policy
                            </Button>
                        </div>
                    </div>
                )}

                {/* Main Content Area */}
                <div className="bg-transparent">
                    {viewMode === 'LIST' ? (
                        <div className="card" style={{ padding: '16px' }}>
                            {loading && slaPolicies.length === 0 ? (
                                <div className="p-xl text-center">
                                    <div className="spinner mx-auto"></div>
                                    <p className="mt-md text-tertiary text-sm">Loading policies...</p>
                                </div>
                            ) : (
                                <SLAList
                                    policies={slaPolicies}
                                    onEdit={handleEdit}
                                    onDelete={handleDelete}
                                    onToggleStatus={handleToggleStatus}
                                />
                            )}
                        </div>
                    ) : (
                        <SLAForm
                            initialData={selectedPolicy}
                            onSave={handleSave}
                            onCancel={() => setViewMode('LIST')}
                            loading={loading}
                        />
                    )}
                </div>
            </div>
        </Layout>
    );
};

export default SLAConfigPage;
