interface Props {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}

// Кнопки «Назад / Далі» для списків із пагінацією
export default function Pager({ page, total, pageSize, onChange }: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label="Сторінки">
      <button
        type="button"
        className="btn btn-secondary"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Назад
      </button>
      <span>
        Сторінка {page} з {totalPages}
      </span>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Далі
      </button>
    </nav>
  );
}
