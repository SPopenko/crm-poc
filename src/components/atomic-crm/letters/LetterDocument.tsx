import { useApplicationTranslate } from "../applications/useApplicationTranslate";

export interface LetterDocumentProps {
  unitName?: string | null;
  number: string;
  date: string;
  body: string;
  signedBy?: string | null;
  preparedBy?: string | null;
}

/** The letter as a sheet of paper: header, title, body and signatures */
export const LetterDocument = ({
  unitName,
  number,
  date,
  body,
  signedBy,
  preparedBy,
}: LetterDocumentProps) => {
  const t = useApplicationTranslate();
  return (
    <article
      aria-label={t("letter_title")}
      data-letter-document
      className="mx-auto max-w-[620px] rounded border bg-white p-8 text-sm leading-6 text-black"
    >
      <div className="flex justify-between gap-4 text-xs text-neutral-600">
        <span className="font-semibold text-black">{unitName}</span>
        <span className="text-right">
          {t("letter_no", { number })}
          <br />
          {date}
        </span>
      </div>
      <h3 className="mt-6 text-center font-semibold">{t("letter_heading")}</h3>
      <p className="mt-4 whitespace-pre-wrap">{body}</p>
      <div className="mt-7 flex justify-between gap-4 text-xs text-neutral-600">
        <span>{signedBy}</span>
        <span className="text-right">
          {preparedBy ? t("letter_prepared_by", { name: preparedBy }) : null}
        </span>
      </div>
    </article>
  );
};
