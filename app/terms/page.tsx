import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Review the terms for using Barakah ERP.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground px-6 py-16">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-3">
          <p className="text-sm font-medium text-primary">Barakah ERP</p>
          <h1 className="text-4xl font-bold tracking-tight">Terms of Service</h1>
          <p className="text-muted-foreground">
            These terms explain the rules for using the Barakah ERP platform.
          </p>
        </div>

        <Card>
          <CardContent className="space-y-5 p-6 leading-relaxed text-sm text-muted-foreground">
            <p>
              Use the platform only for lawful business operations and keep
              account credentials secure.
            </p>
            <p>
              You are responsible for the accuracy of the data you enter,
              including products, sales, supplier balances, and compliance
              records.
            </p>
            <p>
              Plan prices and included features are shown on the public pricing
              page. Custom software changes are scoped and agreed with you
              before work begins.
            </p>
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">Payments and refunds</h2>
              <p>
                All plan payments are final and non-refundable in every
                circumstance, including monthly, annual, and customized plans.
                Annual billing is PKR 100,000 paid once for 12 months of the
                PKR 10,000 per month All-in-One plan. Review the selected plan
                and scope before paying.
              </p>
            </section>
            <p>
              Contact <a className="text-primary underline-offset-4 hover:underline" href="mailto:syeadmuhammedalimazhar@gmail.com">syeadmuhammedalimazhar@gmail.com</a> with questions. We may update these terms when the product or legal requirements change.
            </p>
          </CardContent>
        </Card>

        <div className="flex flex-wrap justify-start gap-3">
          <Button asChild variant="outline"><Link href="/contact">Contact Barakah ERP</Link></Button>
          <Button asChild>
            <Link href="/">Back to Barakah ERP</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
