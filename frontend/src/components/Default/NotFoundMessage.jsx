import { useTranslation } from "react-i18next";
import { ButtonLink, Card } from "../ui";
import { usePageTitle } from "../../hooks/usePageTitle";

// Message for URL ids that don't exist (D02).
export default function NotFoundMessage({ title, listPath, listLabel }) {
  const { t } = useTranslation();
  usePageTitle(title);
  return (
    <Card padding={8} className="text-center">
      <h1 className="text-xl font-semibold text-ui-text-primary">{title}</h1>
      <p className="mt-2 text-sm text-ui-text-secondary">
        {t("layout.notFound.hint")}
      </p>
      <ButtonLink to={listPath} variant="primary" size="md" className="mt-4">
        {t("layout.notFound.goTo", { list: listLabel })}
      </ButtonLink>
    </Card>
  );
}
