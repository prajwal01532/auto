import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';

const YEAR = new Date().getFullYear();

/** Footer shared by the public pages (landing, login, admin login). */
export default function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="footer">
      <span>© {YEAR} {t('appName')} · {t('footer.place')} · <Link to="/admin/login">{t('footer.admin')}</Link></span>
      <span className="credit">{t('footer.credit')} <b>Prajwal Pokhrel</b></span>
    </footer>
  );
}
