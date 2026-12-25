import { useListContext, useTranslate } from "ra-core";

/** Says so when the server holds more records than the list shows */
export const TruncatedListNotice = ({
  shown,
  total,
}: {
  shown: number;
  total: number | undefined;
}) => {
  const translate = useTranslate();
  if (total == null || total <= shown) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {translate("crm.common.list_truncated", { shown, total })}
    </p>
  );
};

/** The same notice for the list of the surrounding ListContext */
export const TruncatedListContextNotice = () => {
  const { data, total } = useListContext();
  return <TruncatedListNotice shown={data?.length ?? 0} total={total} />;
};
