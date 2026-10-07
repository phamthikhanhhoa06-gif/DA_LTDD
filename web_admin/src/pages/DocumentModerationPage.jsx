import { useEffect, useState } from 'react';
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

export default function DocumentModerationPage() {
  const [documents, setDocuments] = useState([]);

  const [loading, setLoading] = useState(true);

  const [processingId, setProcessingId] = useState(null);

  const [error, setError] = useState('');

  const [success, setSuccess] = useState('');

  const [selectedDocument, setSelectedDocument] =
    useState(null);

  const [rejectDocument, setRejectDocument] =
    useState(null);

  const [rejectReason, setRejectReason] =
    useState('');

  const [previewUrl, setPreviewUrl] =
    useState('');

  const [previewLoading, setPreviewLoading] =
    useState(false);

  // ==========================================
  // LOAD DANH SÁCH TÀI LIỆU PENDING
  // ==========================================

  const loadPendingDocuments = async () => {
    try {
      setLoading(true);

      setError('');

      const response = await api.get(
        '/documents/admin/pending'
      );

      setDocuments(response.data.items || []);
    } catch (err) {
      console.error(err);

      setError(
        err.response?.data?.message ||
          'Không thể tải danh sách tài liệu chờ duyệt.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPendingDocuments();
  }, []);

  // ==========================================
  // DỌN PREVIEW URL
  // ==========================================

  const clearPreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl('');
  };

  // ==========================================
  // XEM TRƯỚC TÀI LIỆU
  // ==========================================

  const openDocumentDetail = async (document) => {
    setError('');

    setSuccess('');

    setSelectedDocument(document);

    clearPreview();

    const extension = String(
      document?.dinh_dang_file || ''
    ).toLowerCase();

    // Chỉ preview trực tiếp PDF
    if (extension !== 'pdf') {
      return;
    }

    try {
      setPreviewLoading(true);

      const response = await api.get(
        `/documents/${document.ma_tai_lieu}/preview`,
        {
          responseType: 'blob'
        }
      );

      const blobUrl = URL.createObjectURL(
        response.data
      );

      setPreviewUrl(blobUrl);
    } catch (err) {
      console.error(err);

      setError(
        err.response?.data?.message ||
          'Không thể tải bản xem trước tài liệu.'
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  // ==========================================
  // ĐÓNG CHI TIẾT
  // ==========================================

  const closeDocumentDetail = () => {
    clearPreview();

    setSelectedDocument(null);
  };

  // ==========================================
  // DUYỆT TÀI LIỆU
  // ==========================================

  const handleApprove = async (document) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn duyệt tài liệu "${document.tieu_de}" không?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingId(
        document.ma_tai_lieu
      );

      setError('');

      setSuccess('');

      const response = await api.post(
        `/documents/admin/${document.ma_tai_lieu}/approve`
      );

      setSuccess(
        response.data.message ||
          'Đã duyệt tài liệu thành công.'
      );

      closeDocumentDetail();

      await loadPendingDocuments();
    } catch (err) {
      console.error(err);

      setError(
        err.response?.data?.message ||
          'Không thể duyệt tài liệu.'
      );
    } finally {
      setProcessingId(null);
    }
  };

  // ==========================================
  // MỞ FORM TỪ CHỐI
  // ==========================================

  const openRejectDialog = (document) => {
    setRejectDocument(document);

    setRejectReason('');

    setError('');

    setSuccess('');
  };

  // ==========================================
  // ĐÓNG FORM TỪ CHỐI
  // ==========================================

  const closeRejectDialog = () => {
    if (processingId !== null) {
      return;
    }

    setRejectDocument(null);

    setRejectReason('');
  };

  // ==========================================
  // XÁC NHẬN TỪ CHỐI
  // ==========================================

  const handleReject = async () => {
    const reason = rejectReason.trim();

    if (!reason) {
      setError(
        'Vui lòng nhập lý do từ chối tài liệu.'
      );

      return;
    }

    if (!rejectDocument) {
      return;
    }

    try {
      setProcessingId(
        rejectDocument.ma_tai_lieu
      );

      setError('');

      setSuccess('');

      const response = await api.post(
        `/documents/admin/${rejectDocument.ma_tai_lieu}/reject`,
        {
          ly_do: reason
        }
      );

      setSuccess(
        response.data.message ||
          'Đã từ chối tài liệu.'
      );

      setRejectDocument(null);

      setRejectReason('');

      closeDocumentDetail();

      await loadPendingDocuments();
    } catch (err) {
      console.error(err);

      setError(
        err.response?.data?.message ||
          'Không thể từ chối tài liệu.'
      );
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="document-admin-page">

      {/* =====================================
          HEADER
      ====================================== */}

      <div className="page-header">
        <div>
          <h1>Kiểm duyệt tài liệu</h1>

          <p>
            Xem, kiểm tra và xử lý các tài liệu
            đang chờ Moderator/Admin duyệt.
          </p>
        </div>

        <button
          type="button"
          onClick={loadPendingDocuments}
          disabled={loading}
        >
          {loading
            ? 'Đang tải...'
            : '↻ Làm mới'}
        </button>
      </div>

      {/* =====================================
          ERROR
      ====================================== */}

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      {/* =====================================
          SUCCESS
      ====================================== */}

      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}

      {/* =====================================
          SUMMARY
      ====================================== */}

      <div className="document-summary">
        <div className="summary-card">
          <span className="summary-label">
            Đang chờ duyệt
          </span>

          <strong>
            {documents.length}
          </strong>
        </div>
      </div>

      {/* =====================================
          LOADING
      ====================================== */}

      {loading ? (
        <div className="card empty-state">
          <p>
            Đang tải danh sách tài liệu...
          </p>
        </div>

      ) : documents.length === 0 ? (

        /* =====================================
           EMPTY
        ====================================== */

        <div className="card empty-state">
          <div className="empty-icon">
            ✓
          </div>

          <h3>
            Không có tài liệu chờ duyệt
          </h3>

          <p>
            Hiện tại hàng đợi kiểm duyệt đang
            trống.
          </p>
        </div>

      ) : (

        /* =====================================
           DOCUMENT LIST
        ====================================== */

        <div className="document-list">

          {documents.map((document) => {

            const isProcessing =
              processingId ===
              document.ma_tai_lieu;

            return (
              <div
                className="document-review-card"
                key={document.ma_tai_lieu}
              >

                {/* ============================
                    DOCUMENT INFO
                ============================= */}

                <div className="document-review-main">

                  <div className="document-icon">
                    {String(
                      document.dinh_dang_file || ''
                    ).toLowerCase() === 'pdf'
                      ? 'PDF'
                      : 'FILE'}
                  </div>

                  <div className="document-review-info">

                    <h3>
                      {document.tieu_de ||
                        'Không có tiêu đề'}
                    </h3>

                    <p className="document-description">
                      {document.mo_ta ||
                        'Không có mô tả.'}
                    </p>

                    <div className="document-meta-grid">

                      <div>
                        <span>
                          Người đăng
                        </span>

                        <strong>
                          {document.dang_an_danh
                            ? 'Ẩn danh'
                            : document.ten_nguoi_dang ||
                              '-'}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Email
                        </span>

                        <strong>
                          {document.dang_an_danh
                            ? 'Ẩn danh'
                            : document.email ||
                              '-'}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Môn học
                        </span>

                        <strong>
                          {document.ten_mon_hoc ||
                            '-'}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Loại tài liệu
                        </span>

                        <strong>
                          {document.ten_loai ||
                            '-'}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Năm học
                        </span>

                        <strong>
                          {document.nam_hoc ||
                            '-'}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Định dạng
                        </span>

                        <strong>
                          {document.dinh_dang_file
                            ? document.dinh_dang_file.toUpperCase()
                            : '-'}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Dung lượng
                        </span>

                        <strong>
                          {formatSize(
                            document.dung_luong
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Ngày đăng
                        </span>

                        <strong>
                          {formatDate(
                            document.ngay_tao
                          )}
                        </strong>
                      </div>

                    </div>
                  </div>
                </div>

                {/* ============================
                    ACTIONS
                ============================= */}

                <div className="document-review-actions">

                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() =>
                      openDocumentDetail(
                        document
                      )
                    }
                    disabled={isProcessing}
                  >
                    Xem chi tiết
                  </button>

                  <button
                    type="button"
                    className="button-success"
                    onClick={() =>
                      handleApprove(document)
                    }
                    disabled={isProcessing}
                  >
                    {isProcessing
                      ? 'Đang xử lý...'
                      : '✓ Duyệt'}
                  </button>

                  <button
                    type="button"
                    className="button-danger"
                    onClick={() =>
                      openRejectDialog(
                        document
                      )
                    }
                    disabled={isProcessing}
                  >
                    ✕ Từ chối
                  </button>

                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================
          DOCUMENT DETAIL MODAL
      ====================================== */}

      {selectedDocument && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeDocumentDetail();
            }
          }}
        >

          <div className="modal document-detail-modal">

            {/* HEADER */}

            <div className="modal-header">

              <div>
                <h2>
                  {selectedDocument.tieu_de}
                </h2>

                <span className="status-badge status-pending">
                  {getStatusText(
                    selectedDocument.trang_thai
                  )}
                </span>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeDocumentDetail
                }
              >
                ×
              </button>

            </div>

            {/* BODY */}

            <div className="modal-body">

              {/* PREVIEW */}

              <div className="preview-section">

                <h3>
                  Xem trước tài liệu
                </h3>

                {String(
                  selectedDocument.dinh_dang_file ||
                    ''
                ).toLowerCase() === 'pdf' ? (

                  previewLoading ? (

                    <div className="preview-not-supported">
                      <p>
                        Đang tải bản xem trước...
                      </p>
                    </div>

                  ) : previewUrl ? (

                    <iframe
                      className="document-preview-frame"
                      title={`Preview ${selectedDocument.tieu_de}`}
                      src={previewUrl}
                    />

                  ) : (

                    <div className="preview-not-supported">
                      <p>
                        Không thể hiển thị bản xem
                        trước.
                      </p>
                    </div>

                  )

                ) : (

                  <div className="preview-not-supported">

                    <div className="preview-file-icon">
                      FILE
                    </div>

                    <h3>
                      Chưa hỗ trợ xem trước
                      trực tiếp
                    </h3>

                    <p>
                      Chức năng xem trước trực
                      tiếp hiện áp dụng cho file
                      PDF.
                    </p>

                    <p>
                      Định dạng hiện tại:{' '}
                      <strong>
                        {selectedDocument.dinh_dang_file
                          ?.toUpperCase() || '-'}
                      </strong>
                    </p>

                  </div>
                )}

              </div>

              {/* DOCUMENT DETAILS */}

              <div className="detail-section">

                <h3>
                  Thông tin tài liệu
                </h3>

                <div className="detail-grid">

                  <div>
                    <span>
                      Mã tài liệu
                    </span>

                    <strong>
                      #{selectedDocument.ma_tai_lieu}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Người đăng
                    </span>

                    <strong>
                      {selectedDocument.dang_an_danh
                        ? 'Ẩn danh'
                        : selectedDocument.ten_nguoi_dang ||
                          '-'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Email
                    </span>

                    <strong>
                      {selectedDocument.dang_an_danh
                        ? 'Ẩn danh'
                        : selectedDocument.email ||
                          '-'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Môn học
                    </span>

                    <strong>
                      {selectedDocument.ten_mon_hoc ||
                        '-'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Loại tài liệu
                    </span>

                    <strong>
                      {selectedDocument.ten_loai ||
                        '-'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Năm học
                    </span>

                    <strong>
                      {selectedDocument.nam_hoc ||
                        '-'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Giảng viên
                    </span>

                    <strong>
                      {selectedDocument.ten_giang_vien ||
                        '-'}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Dung lượng
                    </span>

                    <strong>
                      {formatSize(
                        selectedDocument.dung_luong
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>
                      Ngày đăng
                    </span>

                    <strong>
                      {formatDate(
                        selectedDocument.ngay_tao
                      )}
                    </strong>
                  </div>

                </div>

                <div className="detail-description">

                  <span>
                    Mô tả
                  </span>

                  <p>
                    {selectedDocument.mo_ta ||
                      'Không có mô tả.'}
                  </p>

                </div>
              </div>
            </div>

            {/* FOOTER */}

            <div className="modal-footer">

              <button
                type="button"
                className="button-secondary"
                onClick={
                  closeDocumentDetail
                }
              >
                Đóng
              </button>

              <button
                type="button"
                className="button-danger"
                onClick={() =>
                  openRejectDialog(
                    selectedDocument
                  )
                }
                disabled={
                  processingId ===
                  selectedDocument.ma_tai_lieu
                }
              >
                Từ chối
              </button>

              <button
                type="button"
                className="button-success"
                onClick={() =>
                  handleApprove(
                    selectedDocument
                  )
                }
                disabled={
                  processingId ===
                  selectedDocument.ma_tai_lieu
                }
              >
                Duyệt tài liệu
              </button>

            </div>
          </div>
        </div>
      )}

      {/* =====================================
          REJECT MODAL
      ====================================== */}

      {rejectDocument && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeRejectDialog();
            }
          }}
        >

          <div className="modal reject-modal">

            {/* HEADER */}

            <div className="modal-header">

              <div>
                <h2>
                  Từ chối tài liệu
                </h2>

                <p>
                  {rejectDocument.tieu_de}
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={
                  closeRejectDialog
                }
                disabled={
                  processingId !== null
                }
              >
                ×
              </button>

            </div>

            {/* BODY */}

            <div className="modal-body">

              <label
                className="form-label"
                htmlFor="reject-reason"
              >
                Lý do từ chối
                <span className="required">
                  *
                </span>
              </label>

              <textarea
                id="reject-reason"
                className="reject-textarea"
                value={rejectReason}
                onChange={(event) =>
                  setRejectReason(
                    event.target.value
                  )
                }
                placeholder="Nhập lý do cụ thể để người đăng biết cần chỉnh sửa nội dung gì..."
                rows={6}
                disabled={
                  processingId !== null
                }
              />

              <p className="form-hint">
                Lý do này sẽ được lưu vào bảng
                KIEM_DUYET.
              </p>

            </div>

            {/* FOOTER */}

            <div className="modal-footer">

              <button
                type="button"
                className="button-secondary"
                onClick={
                  closeRejectDialog
                }
                disabled={
                  processingId !== null
                }
              >
                Hủy
              </button>

              <button
                type="button"
                className="button-danger"
                onClick={handleReject}
                disabled={
                  processingId !== null ||
                  !rejectReason.trim()
                }
              >
                {processingId !== null
                  ? 'Đang xử lý...'
                  : 'Xác nhận từ chối'}
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}