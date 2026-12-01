import { motion } from "framer-motion";
import { useState } from "react";
import { certificates } from "@/data/certificates";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { EmptyState } from "@/components/ui/EmptyState";
import { CertificateCard } from "@/features/certificates/CertificateCard";
import { CertificateLightbox } from "@/features/certificates/CertificateLightbox";
import {
  useTabStaggerContainer,
  useTabStaggerInitial,
} from "@/components/transitions/tabStagger";

export function CertificatesTab() {
  // Skipped while a dark tab change pops the cards in itself.
  const staggerInitial = useTabStaggerInitial();
  const staggerVariants = useTabStaggerContainer();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = certificates.find((c) => c.id === openId) ?? null;

  return (
    <div>
      <SectionHeading
        title="Certificates"
        subtitle="Credentials earned along the way."
      />
      {certificates.length === 0 ? (
        <EmptyState title="No certificates listed yet" />
      ) : (
        <motion.div
          initial={staggerInitial}
          animate="enter"
          variants={staggerVariants}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2"
        >
          {certificates.map((cert) => (
            <CertificateCard
              key={cert.id}
              certificate={cert}
              onOpen={() => setOpenId(cert.id)}
            />
          ))}
        </motion.div>
      )}
      {open && (
        <CertificateLightbox
          certificate={open}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}
