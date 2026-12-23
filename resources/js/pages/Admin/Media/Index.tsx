import { Head } from '@inertiajs/react';

import MediaManager from '../../../components/MediaManager';
import AdminLayout from '../../../layouts/AdminLayout';

export default function MediaIndex({ prefix }: { prefix: string }) {
    return (
        <>
            <Head title="Media Manager — GoPilot" />

            <AdminLayout
                title="Media Manager"
                subtitle="Upload, organize, rename, crop, and manage your application's media library."
            >
                <MediaManager prefix={prefix} />
            </AdminLayout>
        </>
    );
}
