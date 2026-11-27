import { useEffect, useMemo, useState } from 'react';
import api from '../api';

function formatDate(value) {
    if (!value) return '-';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '-';
    }

    return date.toLocaleString('vi-VN');
}

function formatSize(bytes) {
    if (bytes === null || bytes === undefined) {
        return '-';
    }

    const size = Number(bytes);

    if (Number.isNaN(size)) {
        return '-';
    }

    if (size < 1024) {
        return `${size} B`;
    }

    if (size < 1024 * 1024) {
        return `${(size / 1024).toFixed(1)} KB`;
    }

    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function getStatusText(status) {
    switch (status) {
        case 'pending':
            return 'Chờ duyệt';
        case 'approved':
            return 'Đã duyệt';
        case 'rejected':
            return 'Từ chối';
        case 'hidden':
            return 'Đã ẩn';
        default:
            return status || '-';
    }
}

function getStatusClass(status) {
    switch (status) {
        case 'approved':
            return 'status-approved';
        case 'rejected':
            return 'status-rejected';
        case 'hidden':
            return 'status-hidden';
        case 'pending':
            return 'status-pending';
        default:
            return '';
    }
}

export default function DocumentManagementPage() {
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState(null);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [showDeleted, setShowDeleted] = useState(true);

    const loadDocuments = async () => {
        try {
            setLoading(true);
            setError('');

            /*
             * API hiện tại của backend chưa có endpoint riêng
             * GET /documents/admin/all.
             *
             * Vì vậy trang này lấy dữ liệu từ:
             * - hàng đợi pending
             * - dữ liệu hiện có qua API mine không phù hợp
             *
             * Để quản lý toàn bộ tài liệu đúng yêu cầu Web Admin,
             * backend cần endpoint admin/all.
             */

            const response = await api.get('/documents/admin/all');

            setDocuments(response.data.items || []);
        } catch (err) {
            console.error(err);

            setError(
                err.response?.data?.message ||
                'Không thể tải danh sách tài liệu.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDocuments();
    }, []);

    const handleAction = async (document, action) => {
        let message = '';

        if (action === 'hide') {
            message =
                `Bạn có chắc muốn ẩn tài liệu "${document.tieu_de}" không?`;
        }

        if (action === 'delete') {
            message =
                `Bạn có chắc muốn xóa mềm tài liệu "${document.tieu_de}" không?`;
        }

        if (action === 'restore') {
            message =
                `Bạn có chắc muốn khôi phục tài liệu "${document.tieu_de}" không?`;
        }

        if (!window.confirm(message)) {
            return;
        }

        try {
            setProcessingId(document.ma_tai_lieu);
            setError('');
            setSuccess('');

            let response;

            // XÓA MỀM:
            // Backend dùng DELETE /documents/admin/:id
            if (action === 'delete') {
                response = await api.delete(
                    `/documents/admin/${document.ma_tai_lieu}`
                );
            } else {
                // Ẩn và khôi phục:
                // Backend dùng PATCH /documents/admin/:id/hide
                // hoặc PATCH /documents/admin/:id/restore
                response = await api.patch(
                    `/documents/admin/${document.ma_tai_lieu}/${action}`
                );
            }

            setSuccess(
                response.data.message ||
                'Đã cập nhật tài liệu.'
            );

            await loadDocuments();
        } catch (err) {
            console.error(err);

            setError(
                err.response?.data?.message ||
                'Không thể cập nhật tài liệu.'
            );
        } finally {
            setProcessingId(null);
        }
    };

    const filteredDocuments = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return documents.filter((document) => {
            if (!showDeleted && Number(document.da_xoa) === 1) {
                return false;
            }

            if (
                statusFilter !== 'all' &&
                document.trang_thai !== statusFilter
            ) {
                return false;
            }

            if (!keyword) {
                return true;
            }

            const values = [
                document.tieu_de,
                document.ten_nguoi_dang,
                document.email,
                document.ten_mon_hoc,
                document.ten_loai,
                document.nam_hoc
            ];

            return values.some((value) =>
                String(value || '')
                    .toLowerCase()
                    .includes(keyword)
            );
        });
    }, [
        documents,
        search,
        statusFilter,
        showDeleted
    ]);

    return (
        <div className="document-admin-page">
            <div className="page-header">
                <div>
                    <h1>Quản lý tài liệu</h1>

                    <p>
                        Quản lý trạng thái tài liệu, ẩn, xóa mềm
                        và khôi phục.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={loadDocuments}
                    disabled={loading}
                >
                    {loading ? 'Đang tải...' : '↻ Làm mới'}
                </button>
            </div>

            {error && (
                <div className="alert alert-error">
                    {error}
                </div>
            )}

            {success && (
                <div className="alert alert-success">
                    {success}
                </div>
            )}

            <div className="document-toolbar card">
                <div className="toolbar-field">
                    <label htmlFor="document-search">
                        Tìm kiếm
                    </label>

                    <input
                        id="document-search"
                        type="text"
                        value={search}
                        onChange={(event) =>
                            setSearch(event.target.value)
                        }
                        placeholder="Tiêu đề, người đăng, môn học..."
                    />
                </div>

                <div className="toolbar-field">
                    <label htmlFor="document-status">
                        Trạng thái
                    </label>

                    <select
                        id="document-status"
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                    >
                        <option value="all">
                            Tất cả
                        </option>

                        <option value="pending">
                            Chờ duyệt
                        </option>

                        <option value="approved">
                            Đã duyệt
                        </option>

                        <option value="rejected">
                            Từ chối
                        </option>

                        <option value="hidden">
                            Đã ẩn
                        </option>
                    </select>
                </div>

                <label className="checkbox-field">
                    <input
                        type="checkbox"
                        checked={showDeleted}
                        onChange={(event) =>
                            setShowDeleted(event.target.checked)
                        }
                    />

                    <span>
                        Hiển thị tài liệu đã xóa mềm
                    </span>
                </label>
            </div>

            <div className="document-count">
                Hiển thị{' '}
                <strong>
                    {filteredDocuments.length}
                </strong>{' '}
                tài liệu
            </div>

            {loading ? (
                <div className="card empty-state">
                    <p>
                        Đang tải danh sách tài liệu...
                    </p>
                </div>
            ) : filteredDocuments.length === 0 ? (
                <div className="card empty-state">
                    <div className="empty-icon">📄</div>

                    <h3>
                        Không có tài liệu
                    </h3>

                    <p>
                        Không tìm thấy tài liệu phù hợp với
                        điều kiện hiện tại.
                    </p>
                </div>
            ) : (
                <div className="table-card card">
                    <div className="table-wrapper">
                        <table className="document-management-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Tài liệu</th>
                                    <th>Người đăng</th>
                                    <th>Môn học</th>
                                    <th>Định dạng</th>
                                    <th>Dung lượng</th>
                                    <th>Xem / Tải</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày tạo</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredDocuments.map((document) => {
                                    const deleted =
                                        Number(document.da_xoa) === 1;

                                    const processing =
                                        processingId ===
                                        document.ma_tai_lieu;

                                    return (
                                        <tr
                                            key={document.ma_tai_lieu}
                                            className={
                                                deleted
                                                    ? 'document-row-deleted'
                                                    : ''
                                            }
                                        >
                                            <td>
                                                #{document.ma_tai_lieu}
                                            </td>

                                            <td>
                                                <div className="document-table-title">
                                                    <strong>
                                                        {document.tieu_de || '-'}
                                                    </strong>

                                                    {document.mo_ta && (
                                                        <small>
                                                            {document.mo_ta}
                                                        </small>
                                                    )}
                                                </div>
                                            </td>

                                            <td>
                                                {document.dang_an_danh
                                                    ? 'Ẩn danh'
                                                    : document.ten_nguoi_dang ||
                                                    '-'}

                                                {!document.dang_an_danh &&
                                                    document.email && (
                                                        <small className="table-subtext">
                                                            {document.email}
                                                        </small>
                                                    )}
                                            </td>

                                            <td>
                                                {document.ten_mon_hoc || '-'}
                                            </td>

                                            <td>
                                                {document.dinh_dang_file
                                                    ? document.dinh_dang_file.toUpperCase()
                                                    : '-'}
                                            </td>

                                            <td>
                                                {formatSize(
                                                    document.dung_luong
                                                )}
                                            </td>

                                            <td>
                                                <div>
                                                    <strong>{Number(document.luot_tai || 0).toLocaleString('vi-VN')}</strong> tải
                                                </div>
                                                <small className="table-subtext">
                                                    {Number(document.luot_xem || 0).toLocaleString('vi-VN')} xem
                                                </small>
                                            </td>

                                            <td>
                                                <span
                                                    className={`status-badge ${getStatusClass(
                                                        document.trang_thai
                                                    )}`}
                                                >
                                                    {getStatusText(
                                                        document.trang_thai
                                                    )}
                                                </span>

                                                {deleted && (
                                                    <span className="deleted-label">
                                                        Đã xóa mềm
                                                    </span>
                                                )}
                                            </td>

                                            <td>
                                                {formatDate(
                                                    document.ngay_tao
                                                )}
                                            </td>

                                            <td>
                                                <div className="table-actions">
                                                    {!deleted && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="button-warning"
                                                                onClick={() =>
                                                                    handleAction(
                                                                        document,
                                                                        'hide'
                                                                    )
                                                                }
                                                                disabled={processing}
                                                            >
                                                                Ẩn
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="button-danger"
                                                                onClick={() =>
                                                                    handleAction(
                                                                        document,
                                                                        'delete'
                                                                    )
                                                                }
                                                                disabled={processing}
                                                            >
                                                                Xóa mềm
                                                            </button>
                                                        </>
                                                    )}

                                                    {deleted && (
                                                        <button
                                                            type="button"
                                                            className="button-success"
                                                            onClick={() =>
                                                                handleAction(
                                                                    document,
                                                                    'restore'
                                                                )
                                                            }
                                                            disabled={processing}
                                                        >
                                                            Khôi phục
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}