import { redirect } from "next/navigation";

// Paid access is closed; accounts are authorised by the administrator.
export default function PaymentSuccessPage() {
  redirect("/");
}
