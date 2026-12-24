"""Canonical registry of all 11 supported Common Paper legal document types."""

from dataclasses import dataclass
from functools import cached_property
from typing import Literal

DocumentTypeId = Literal[
    "mutual-nda",
    "ai-addendum",
    "baa",
    "csa",
    "dpa",
    "design-partner",
    "partnership",
    "pilot",
    "psa",
    "sla",
    "software-license",
]


@dataclass(frozen=True)
class FieldSpec:
    """Metadata for a single fillable document field."""

    key: str
    label: str
    field_type: Literal["text", "date"] = "text"


@dataclass(frozen=True)
class DocumentSpec:
    """Metadata and fillable schema for a supported legal agreement."""

    id: DocumentTypeId
    name: str
    short_name: str
    filename: str
    summary: str
    party1_role: str
    party2_role: str
    fields: tuple[FieldSpec, ...]

    @cached_property
    def field_map(self) -> dict[str, FieldSpec]:
        return {field.key: field for field in self.fields}


DOCUMENT_SPECS: tuple[DocumentSpec, ...] = (
    DocumentSpec(
        id="mutual-nda",
        name="Mutual Non-Disclosure Agreement",
        short_name="Mutual NDA",
        filename="Mutual-NDA.md",
        summary="Two parties exchanging confidential information for a defined business purpose.",
        party1_role="Party 1",
        party2_role="Party 2",
        fields=(
            FieldSpec("purpose", "Purpose"),
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("governingLaw", "Governing Law (State)"),
            FieldSpec("jurisdiction", "Jurisdiction (City/County & State)"),
            FieldSpec("modifications", "MNDA Modifications"),
        ),
    ),
    DocumentSpec(
        id="ai-addendum",
        name="AI Addendum",
        short_name="AI Addendum",
        filename="AI-Addendum.md",
        summary="Supplements a primary agreement with AI usage, model training, and IP terms.",
        party1_role="Provider",
        party2_role="Customer",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("trainingData", "Training Data"),
            FieldSpec("trainingPurposes", "Training Purposes"),
            FieldSpec("trainingRestrictions", "Training Restrictions"),
            FieldSpec("improvementRestrictions", "Improvement Restrictions"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="baa",
        name="Business Associate Agreement (BAA)",
        short_name="BAA",
        filename="BAA.md",
        summary="HIPAA compliance terms governing Protected Health Information (PHI).",
        party1_role="Provider",
        party2_role="Company",
        fields=(
            FieldSpec("effectiveDate", "BAA Effective Date", "date"),
            FieldSpec("agreement", "Primary Agreement Reference"),
            FieldSpec("breachNotificationPeriod", "Breach Notification Period"),
            FieldSpec("limitations", "Limitations on Use or Disclosure"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="csa",
        name="Cloud Service Agreement (CSA)",
        short_name="CSA",
        filename="CSA.md",
        summary="B2B SaaS / cloud software subscription terms, fees, security, and liability.",
        party1_role="Provider",
        party2_role="Customer",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("orderDate", "Order Date", "date"),
            FieldSpec("subscriptionPeriod", "Subscription Period"),
            FieldSpec("nonRenewalNoticeDate", "Non-Renewal Notice Period"),
            FieldSpec("technicalSupport", "Technical Support"),
            FieldSpec("generalCapAmount", "General Cap Amount"),
            FieldSpec("governingLaw", "Governing Law (State)"),
            FieldSpec("chosenCourts", "Chosen Courts (Jurisdiction)"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="dpa",
        name="Data Processing Agreement (DPA)",
        short_name="DPA",
        filename="DPA.md",
        summary="Personal data processing terms for GDPR / CCPA compliance.",
        party1_role="Provider",
        party2_role="Customer",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("agreement", "Primary Agreement Reference"),
            FieldSpec("categoriesOfPersonalData", "Categories of Personal Data"),
            FieldSpec("categoriesOfDataSubjects", "Categories of Data Subjects"),
            FieldSpec("natureAndPurpose", "Nature and Purpose of Processing"),
            FieldSpec("durationOfProcessing", "Duration of Processing"),
            FieldSpec("approvedSubprocessors", "Approved Subprocessors"),
            FieldSpec("governingMemberState", "Governing Member State / Law"),
            FieldSpec("providerSecurityContact", "Provider Security Contact"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="design-partner",
        name="Design Partner Agreement",
        short_name="Design Partner",
        filename="design-partner-agreement.md",
        summary="Early-stage product evaluation, feedback rights, and confidentiality with a design partner.",
        party1_role="Provider",
        party2_role="Partner",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("program", "Design Partner Program Description"),
            FieldSpec("term", "Program Term"),
            FieldSpec("fees", "Fees"),
            FieldSpec("governingLaw", "Governing Law (State)"),
            FieldSpec("chosenCourts", "Chosen Courts (Jurisdiction)"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="partnership",
        name="Partnership Agreement",
        short_name="Partnership",
        filename="Partnership-Agreement.md",
        summary="Commercial referral, reseller, or co-marketing partnership terms.",
        party1_role="Company",
        party2_role="Partner",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("endDate", "End Date", "date"),
            FieldSpec("obligations", "Partner Obligations"),
            FieldSpec("territory", "Territory"),
            FieldSpec("paymentSchedule", "Payment Schedule"),
            FieldSpec("paymentProcess", "Payment Process"),
            FieldSpec("generalCapAmount", "General Cap Amount"),
            FieldSpec("governingLaw", "Governing Law (State)"),
            FieldSpec("chosenCourts", "Chosen Courts (Jurisdiction)"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="pilot",
        name="Pilot Agreement",
        short_name="Pilot Agreement",
        filename="Pilot-Agreement.md",
        summary="Limited-time product trial or proof-of-concept evaluation before full subscription.",
        party1_role="Provider",
        party2_role="Customer",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("pilotPeriod", "Pilot Period"),
            FieldSpec("generalCapAmount", "General Cap Amount"),
            FieldSpec("governingLaw", "Governing Law (State)"),
            FieldSpec("chosenCourts", "Chosen Courts (Jurisdiction)"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="psa",
        name="Professional Services Agreement (PSA)",
        short_name="PSA",
        filename="psa.md",
        summary="Consulting, implementation, or custom services with deliverables, IP, and fees.",
        party1_role="Provider",
        party2_role="Customer",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("sowTerm", "SOW Term"),
            FieldSpec("deliverables", "Deliverables"),
            FieldSpec("fees", "Fees"),
            FieldSpec("paymentPeriod", "Payment Period"),
            FieldSpec("generalCapAmount", "General Cap Amount"),
            FieldSpec("governingLaw", "Governing Law (State)"),
            FieldSpec("chosenCourts", "Chosen Courts (Jurisdiction)"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="sla",
        name="Service Level Agreement (SLA)",
        short_name="SLA",
        filename="sla.md",
        summary="Cloud service uptime targets, support response times, and service credit remedies.",
        party1_role="Provider",
        party2_role="Customer",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("subscriptionPeriod", "Subscription Period"),
            FieldSpec("targetUptime", "Target Uptime"),
            FieldSpec("targetResponseTime", "Target Response Time"),
            FieldSpec("supportChannel", "Support Channel"),
            FieldSpec("uptimeCredit", "Uptime Credit"),
            FieldSpec("responseTimeCredit", "Response Time Credit"),
            FieldSpec("scheduledDowntime", "Scheduled Downtime"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
    DocumentSpec(
        id="software-license",
        name="Software License Agreement",
        short_name="Software License",
        filename="Software-License-Agreement.md",
        summary="Licensing downloadable, self-hosted, or on-premises software with warranty and liability terms.",
        party1_role="Provider",
        party2_role="Customer",
        fields=(
            FieldSpec("effectiveDate", "Effective Date", "date"),
            FieldSpec("orderDate", "Order Date", "date"),
            FieldSpec("subscriptionPeriod", "Subscription Period"),
            FieldSpec("permittedUses", "Permitted Uses"),
            FieldSpec("licenseLimits", "License Limits"),
            FieldSpec("paymentProcess", "Payment Process"),
            FieldSpec("warrantyPeriod", "Warranty Period"),
            FieldSpec("generalCapAmount", "General Cap Amount"),
            FieldSpec("governingLaw", "Governing Law (State)"),
            FieldSpec("chosenCourts", "Chosen Courts (Jurisdiction)"),
            FieldSpec("modifications", "Additional Terms / Modifications"),
        ),
    ),
)

DOCUMENT_REGISTRY: dict[DocumentTypeId, DocumentSpec] = {
    spec.id: spec for spec in DOCUMENT_SPECS
}


def format_catalog_for_prompt() -> str:
    """Render a compact 11-line catalog summary with field keys for the LLM system prompt."""
    return "\n".join(
        f"- {spec.id}: {spec.name} — {spec.summary} "
        f"(keys: {', '.join(f.key for f in spec.fields)})"
        for spec in DOCUMENT_SPECS
    )
