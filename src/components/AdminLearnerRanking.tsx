import { useEffect, useState } from 'react';
import { fetchAdminUsers, type AdminUsersListResponse } from '../utils/backendApi';

const LEARNERS_PER_PAGE = 10;

interface AdminLearnerRankingProps {
  refreshKey: number;
  onOpenUser: (userId: string) => void;
}

export default function AdminLearnerRanking({ refreshKey, onOpenUser }: AdminLearnerRankingProps) {
  const [pageRequest, setPageRequest] = useState({ page: 1 });
  const [ranking, setRanking] = useState<AdminUsersListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    async function loadPage() {
      try {
        const data = await fetchAdminUsers({
          sort: 'xp_desc',
          page: pageRequest.page,
          limit: LEARNERS_PER_PAGE,
        });
        if (cancelled) return;
        if (pageRequest.page > data.pagination.totalPages) {
          setPageRequest({ page: data.pagination.totalPages });
        } else {
          setRanking(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Không thể tải bảng xếp hạng.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadPage();
    return () => { cancelled = true; };
  }, [pageRequest, refreshKey]);

  const pagination = ranking?.pagination;
  const rankOffset = pagination ? (pagination.page - 1) * pagination.limit : 0;

  return (
    <section
      className="admin-card admin-learner-ranking"
      aria-labelledby="admin-learner-ranking-title"
      data-no-shopee-redirect="true"
    >
      <h3 id="admin-learner-ranking-title">🏆 Xếp hạng người dùng theo XP</h3>
      {loading && <p className="admin-muted" role="status">Đang tải bảng xếp hạng...</p>}
      {error && (
        <div className="admin-card-head">
          <p className="admin-muted" role="alert">{error}</p>
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => setPageRequest({ page: pageRequest.page })}
          >
            Thử lại
          </button>
        </div>
      )}
      {ranking && (
        <div aria-busy={loading}>
          {ranking.users.length === 0 ? (
            <p className="admin-muted">Chưa có người dùng nào.</p>
          ) : (
            <div className="admin-rank-list">
              {ranking.users.map((learner, index) => (
                <button
                  key={learner.id}
                  type="button"
                  className="admin-rank-row is-clickable"
                  onClick={() => onOpenUser(learner.id)}
                >
                  <span className="admin-rank-num">#{rankOffset + index + 1}</span>
                  <span className="admin-rank-info">
                    <strong>
                      {learner.name}{' '}
                      {learner.role === 'admin' && <span className="admin-pill is-admin">ADMIN</span>}
                      {learner.status === 'banned' && <span className="admin-pill is-danger">Đã khóa</span>}
                    </strong>
                    <span>{learner.email} · Lv.{learner.level} · 🔥 {learner.streakDays} ngày</span>
                  </span>
                  <span className="admin-rank-xp">{learner.xp.toLocaleString('vi-VN')} XP</span>
                </button>
              ))}
            </div>
          )}
          {pagination && pagination.totalPages > 1 && (
            <nav className="admin-pagination" aria-label="Phân trang bảng xếp hạng">
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={loading || pagination.page <= 1}
                onClick={() => setPageRequest({ page: pagination.page - 1 })}
              >
                ← Trang trước
              </button>
              <span role="status">
                Trang {pagination.page} / {pagination.totalPages} ({pagination.total.toLocaleString('vi-VN')} người dùng)
              </span>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={loading || pagination.page >= pagination.totalPages}
                onClick={() => setPageRequest({ page: pagination.page + 1 })}
              >
                Trang sau →
              </button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
