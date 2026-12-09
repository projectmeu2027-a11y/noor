import { Link } from "@tanstack/react-router";

import { buttonStyles } from "./button-styles";
import { NoticeBanner } from "./ui-bits";

export function AccessDenied() {
  return (
    <div className="mx-auto max-w-2xl">
      <NoticeBanner title="هذه الصفحة غير متاحة لحسابك">
        كل لوحة محمية حسب نوع الحساب، ولا يمكن عرض بياناتها بهذا الحساب.
      </NoticeBanner>
      <Link to="/" className={buttonStyles({ className: "mt-5" })}>
        العودة إلى الرئيسية
      </Link>
    </div>
  );
}
