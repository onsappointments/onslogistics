import mongoose from "mongoose";

const { Schema } = mongoose;

/*
 * CustomsChecklist
 *
 * A checklist is always attached to an existing ERP Job.
 * This model is being built incrementally from the supplied Focus checklist
 * documents. The first populated workflow is Import Sea (ICD).
 *
 * IMPORTANT:
 * - Keep printed fields even when they are blank in the reference checklist.
 * - Do not silently derive or overwrite operator-confirmed customs values.
 * - Arrays represent repeatable rows/blocks in the source document.
 * - The remaining workflow scopes are intentionally reserved for later
 *   document-by-document breakdowns.
 */

const nullableString = { type: String, default: "" };
const nullableNumber = { type: Number, default: null };
const nullableDate = { type: Date, default: null };

const AddressSchema = new Schema(
  {
    line1: nullableString,
    line2: nullableString,
    line3: nullableString,
    city: nullableString,
    state: nullableString,
    postalCode: nullableString,
    country: nullableString,
    fullAddress: nullableString,
  },
  { _id: false }
);

const PartySchema = new Schema(
  {
    name: nullableString,
    iec: nullableString,
    pan: nullableString,
    gstin: nullableString,
    address: { type: AddressSchema, default: () => ({}) },
    adCode: nullableString,
    bankAccountNumber: nullableString,
    bankName: nullableString,
    bankBranch: nullableString,
  },
  { _id: false }
);

const MoneySchema = new Schema(
  {
    amount: nullableNumber,
    currency: nullableString,
  },
  { _id: false }
);

const RateAmountSchema = new Schema(
  {
    rate: nullableNumber,
    amount: nullableNumber,
    currency: nullableString,
    percentage: nullableNumber,
  },
  { _id: false }
);

const ExchangeRateSchema = new Schema(
  {
    foreignCurrency: nullableString,
    foreignCurrencyUnit: nullableNumber,
    inrAmount: nullableNumber,
    inrUnit: nullableNumber,
  },
  { _id: false }
);

/* -------------------------------------------------------------------------- */
/* GLOBAL SCOPE                                                               */
/* Fields common to the customs checklist record, irrespective of workflow.  */
/* -------------------------------------------------------------------------- */

const GlobalScopeSchema = new Schema(
  {
    documentTitle: { type: String, default: "CUSTOMS CHECKLIST" },
    companyName: nullableString,
    customsBrokerName: nullableString,
    customsBrokerLicenceNumber: nullableString,
    customsStationCode: nullableString,
    customsStationName: nullableString,
    customsStationType: nullableString,

    // Checklist/document generation metadata (not a customs filing response).
    sourceSystem: { type: String, default: "ONS ERP" },
    sourceTemplate: nullableString,
    sourceTemplateVersion: nullableString,
    generatedAt: nullableDate,
    generatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },

    // Common declaration/checklist header.
    declarationNumber: nullableString,
    declarationDate: nullableDate,
    customsClearanceType: nullableString,
    declarationType: nullableString,
    docketReferenceNumber: nullableString,
    docketReferenceDate: nullableDate,

    // Importer/exporter party identity is shared conceptually across scopes.
    importer: { type: PartySchema, default: () => ({}) },
    exporter: { type: PartySchema, default: () => ({}) },
    buyer: { type: PartySchema, default: () => ({}) },
    seller: { type: PartySchema, default: () => ({}) },

    // Shared authorisation / broker identity.
    authorisedSignatory: nullableString,
    authorisedSignatoryDesignation: nullableString,
    declarationPlace: nullableString,
    declarationDateSigned: nullableDate,

    // Preserve the exact declaration text printed by the source template.
    declarationStatements: { type: [String], default: [] },
    generalRemarks: nullableString,
  },
  { _id: false }
);

/* -------------------------------------------------------------------------- */
/* IMPORT SEA (ICD) SCOPE                                                     */
/* Based on CHECKLIST_108_WITH_BE.pdf (Focus Import Sea ICD, Job 108).        */
/* -------------------------------------------------------------------------- */

const ImportSeaIcdTransportSchema = new Schema(
  {
    igmNumber: nullableString,
    igmDate: nullableDate,
    inwardDate: nullableDate,
    portOfLoading: nullableString,
    portOfOrigin: nullableString,
    countryOfOrigin: nullableString,
    countryOfConsignment: nullableString,
    blNumber: nullableString,
    blDate: nullableDate,
    houseBlNumber: nullableString,
    houseBlDate: nullableDate,
    numberOfPackages: nullableNumber,
    packageUnit: nullableString,
    grossWeight: nullableNumber,
    grossWeightUnit: nullableString,
    marksAndNumbers: nullableString,
    reportingPortCode: nullableString,
    reportingPortName: nullableString,
    gatewayIgmNumber: nullableString,
    gatewayIgmDate: nullableDate,
    gatewayPortCode: nullableString,
    gatewayPortName: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdDeclarationFlagsSchema = new Schema(
  {
    kachchaBillOfEntry: nullableString,
    greenChannel: nullableString,
    highSeaSale: nullableString,
    section48: nullableString,
    priorBillOfEntry: nullableString,
    firstCheck: nullableString,
    ucrNumber: nullableString,
    ucrType: nullableString,
    paymentMethodCode: nullableString,
    paymentMethodDescription: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdInvoiceSchema = new Schema(
  {
    invoiceSerialNumber: nullableNumber,
    invoiceNumber: nullableString,
    invoiceDate: nullableDate,
    invoiceValue: { type: MoneySchema, default: () => ({}) },
    termsOfInvoiceCode: nullableString,
    termsOfInvoiceDescription: nullableString,

    freight: { type: RateAmountSchema, default: () => ({}) },
    insurance: { type: RateAmountSchema, default: () => ({}) },
    load: { type: RateAmountSchema, default: () => ({}) },
    commission: { type: RateAmountSchema, default: () => ({}) },

    svbReferenceNumber: nullableString,
    svbReferenceDate: nullableDate,
    svbLoadAssessableValue: nullableNumber,
    svbLoadDuty: nullableNumber,
    customsHouse: nullableString,

    highSeaSaleLoadRate: nullableNumber,
    highSeaSaleLoadAmount: nullableNumber,
    miscellaneousCharges: { type: RateAmountSchema, default: () => ({}) },
    otherMiscellaneousCharges: { type: MoneySchema, default: () => ({}) },
    discount: { type: RateAmountSchema, default: () => ({}) },
    termsPlace: nullableString,

    aeoCode: nullableString,
    aeoCountry: nullableString,
    aeoRole: nullableString,
    buyerAndSellerRelated: nullableString,

    exchangeRates: { type: [ExchangeRateSchema], default: [] },
    supplier: { type: PartySchema, default: () => ({}) },
  },
  { _id: false }
);

const ImportSeaIcdDutySchema = new Schema(
  {
    dutyType: nullableString,
    notificationNumber: nullableString,
    notificationSerialNumber: nullableString,
    rate: nullableNumber,
    amount: nullableNumber,
    currency: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdItemSchema = new Schema(
  {
    serialNumber: nullableNumber,
    ritc: nullableString,
    description: nullableString,
    rsp: nullableNumber,
    load: nullableNumber,
    provisionalFlag: nullableString,
    quantity: nullableNumber,
    quantityUnit: nullableString,
    endUse: nullableString,
    unitPrice: nullableNumber,
    unitPriceCurrency: nullableString,
    cth: nullableString,

    customsNotificationNumber: nullableString,
    customsNotificationSerialNumber: nullableString,
    customsDutyRate: nullableNumber,
    bcdAmount: nullableNumber,

    unit: nullableString,
    country: nullableString,
    assessableValue: nullableNumber,
    ceth: nullableString,
    exciseNotificationNumber: nullableString,
    exciseNotificationSerialNumber: nullableString,
    exciseDutyRate: nullableNumber,
    cvdAmount: nullableNumber,

    aidcCustoms: { type: ImportSeaIcdDutySchema, default: () => ({}) },
    socialWelfareSurcharge: { type: ImportSeaIcdDutySchema, default: () => ({}) },
    healthCessCustoms: { type: ImportSeaIcdDutySchema, default: () => ({}) },
    additionalDutyImports: { type: ImportSeaIcdDutySchema, default: () => ({}) },
    igst: { type: ImportSeaIcdDutySchema, default: () => ({}) },
    igstCess: { type: ImportSeaIcdDutySchema, default: () => ({}) },

    // Additional duty rows printed in the duty section or returned by Customs.
    otherDuties: { type: [ImportSeaIcdDutySchema], default: [] },
  },
  { _id: false }
);

const ImportSeaIcdDutySummaryLineSchema = new Schema(
  {
    dutyName: nullableString,
    notificationNumber: nullableString,
    notificationSerialNumber: nullableString,
    rate: nullableNumber,
    assessableValue: nullableNumber,
    amount: nullableNumber,
  },
  { _id: false }
);

const ImportSeaIcdDutySummarySchema = new Schema(
  {
    assessableValue: nullableNumber,
    lines: { type: [ImportSeaIcdDutySummaryLineSchema], default: [] },
    totalDutyPayable: nullableNumber,
    totalDutyPayableInWords: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdContainerSchema = new Schema(
  {
    igmReference: nullableString,
    containerType: nullableString,
    containerNumber: nullableString,
    truckNumber: nullableString,
    sealNumber: nullableString,
    containerSize: nullableString,
    fclLcl: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdCommercialTaxSchema = new Schema(
  {
    state: nullableString,
    taxType: nullableString,
    registrationNumber: nullableString,
    igstAssessableValue: nullableNumber,
    igstAmount: nullableNumber,
    igstCessAmount: nullableNumber,
  },
  { _id: false }
);

const ImportSeaIcdSbDutyNotificationSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    notificationNumberL: nullableString,
    notificationSerialNumberL: nullableString,
    dutyType: nullableString,
    additionalFlag: nullableString,
    notificationNumberE: nullableString,
    notificationSerialNumberE: nullableString,
    issuedBy: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdStatementSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    declarationType: nullableString,
    declarationNumber: nullableString,
    declarationDate: nullableDate,
    statementType: nullableString,
    statementCode: nullableString,
    statementText: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdSupportingDocumentSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    chaLicenceNumber: nullableString,
    iec: nullableString,
    icegateId: nullableString,
    irnNumber: nullableString,
    documentNumber: nullableString,
    documentTypeCode: nullableString,
    documentTypeDescription: nullableString,
    placeOfIssue: nullableString,
    issuedDate: nullableDate,
    expiryDate: nullableDate,
    issuingParty: { type: PartySchema, default: () => ({}) },
    beneficiary: { type: PartySchema, default: () => ({}) },
  },
  { _id: false }
);

const ImportSeaIcdSvbDetailSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    referenceNumber: nullableString,
    referenceDate: nullableDate,
    portCode: nullableString,
    lab: nullableString,
    pf: nullableString,
    loadDate: nullableDate,
    loadPf: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdPreviousBillOfEntrySchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    billOfEntryNumber: nullableString,
    billOfEntryDate: nullableDate,
    portCode: nullableString,
    unitPrice: nullableNumber,
    currency: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdReimportSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    notificationNumber: nullableString,
    notificationSerialNumber: nullableString,
    freight: nullableNumber,
    insurance: nullableNumber,
    duty: nullableNumber,
    shippingBillNumber: nullableString,
    shippingBillDate: nullableDate,
    portCode: nullableString,
    shippingBillInvoiceNumber: nullableString,
    shippingBillItemNumber: nullableNumber,
  },
  { _id: false }
);

const ImportSeaIcdManufacturerSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    type: nullableString,
    manufacturerCode: nullableString,
    sourceCountry: nullableString,
    transactionCountry: nullableString,
    address: { type: AddressSchema, default: () => ({}) },
  },
  { _id: false }
);

const ImportSeaIcdAccessorySchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    accessoryItemDetails: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdLicenceSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    licenceSerialNumber: nullableString,
    licenceNumber: nullableString,
    licenceDate: nullableDate,
    licenceCode: nullableString,
    portCode: nullableString,
    debitValue: nullableNumber,
    quantity: nullableNumber,
    quantityUnit: nullableString,
    debitDuty: nullableNumber,
  },
  { _id: false }
);

const ImportSeaIcdSchemeDutyForegoneSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    exemptionReference: nullableString,
    schemeNotificationNumber: nullableString,
    schemeNotificationSerialNumber: nullableString,
    bcdRate: nullableNumber,
    cvdRate: nullableNumber,
    bcdAmountForegone: nullableNumber,
    otherAmountForegone: nullableNumber,
  },
  { _id: false }
);

const ImportSeaIcdCertificateSchema = new Schema(
  {
    certificateNumber: nullableString,
    certificateDate: nullableDate,
    certificateType: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdHighSeaSaleSchema = new Schema(
  {
    precedingLevel: nullableString,
    prcLevel: nullableString,
    iec: nullableString,
    branchSerialNumber: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdSingleWindowDeclarationSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    informationType: nullableString,
    qualifier: nullableString,
    informationCode: nullableString,
    informationText: nullableString,
    informationMeasure: nullableNumber,
    unitOfQuantity: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdSingleWindowConstituentSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    constituentSerialNumber: nullableString,
    name: nullableString,
    code: nullableString,
    percentage: nullableNumber,
    yieldPercentage: nullableNumber,
    ingredient: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdSingleWindowControlSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    controlType: nullableString,
    location: nullableString,
    startDate: nullableDate,
    endDate: nullableDate,
    resultCode: nullableString,
    resultText: nullableString,
  },
  { _id: false }
);

const ImportSeaIcdComplianceSchema = new Schema(
  {
    rmsExaminationOrder: nullableString,
    examinationInstructions: nullableString,
    pgaExaminationInstructions: {
      type: [
        new Schema(
          {
            invoiceNumber: nullableString,
            itemNumber: nullableNumber,
            agency: nullableString,
            status: nullableString,
            instruction: nullableString,
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    compulsoryCompliance: nullableString,
    assistantCommissionerRemarks: nullableString,
    examinationReport: nullableString,
    superintendentComments: nullableString,
    outOfChargeNumber: nullableString,
    outOfChargeDate: nullableDate,
  },
  { _id: false }
);

const ImportSeaIcdScopeSchema = new Schema(
  {
    transport: { type: ImportSeaIcdTransportSchema, default: () => ({}) },
    declarationFlags: { type: ImportSeaIcdDeclarationFlagsSchema, default: () => ({}) },

    invoices: { type: [ImportSeaIcdInvoiceSchema], default: [] },
    items: { type: [ImportSeaIcdItemSchema], default: [] },
    dutySummary: { type: ImportSeaIcdDutySummarySchema, default: () => ({}) },

    containers: { type: [ImportSeaIcdContainerSchema], default: [] },
    commercialTaxDeclarations: { type: [ImportSeaIcdCommercialTaxSchema], default: [] },
    sbDutyIgstNotificationDetails: { type: [ImportSeaIcdSbDutyNotificationSchema], default: [] },
    statements: { type: [ImportSeaIcdStatementSchema], default: [] },
    supportingDocuments: { type: [ImportSeaIcdSupportingDocumentSchema], default: [] },

    // Focus "Other Additional Information" blocks A–O.
    svbDetails: { type: [ImportSeaIcdSvbDetailSchema], default: [] },
    previousBillsOfEntry: { type: [ImportSeaIcdPreviousBillOfEntrySchema], default: [] },
    reimportDetails: { type: [ImportSeaIcdReimportSchema], default: [] },
    manufacturerProducerGrowerDetails: { type: [ImportSeaIcdManufacturerSchema], default: [] },
    accessoryDetails: { type: [ImportSeaIcdAccessorySchema], default: [] },
    licenceDetails: { type: [ImportSeaIcdLicenceSchema], default: [] },
    schemeDutyForegoneDetails: { type: [ImportSeaIcdSchemeDutyForegoneSchema], default: [] },
    certificateDetails: { type: [ImportSeaIcdCertificateSchema], default: [] },
    highSeaSaleDetails: { type: [ImportSeaIcdHighSeaSaleSchema], default: [] },
    singleWindowDeclarations: { type: [ImportSeaIcdSingleWindowDeclarationSchema], default: [] },
    singleWindowConstituents: { type: [ImportSeaIcdSingleWindowConstituentSchema], default: [] },
    singleWindowControls: { type: [ImportSeaIcdSingleWindowControlSchema], default: [] },
    additionalSupportingDocuments: { type: [ImportSeaIcdSupportingDocumentSchema], default: [] },
    additionalContainerDetails: { type: [ImportSeaIcdContainerSchema], default: [] },
    additionalInvoiceDetails: { type: [ImportSeaIcdInvoiceSchema], default: [] },

    compliance: { type: ImportSeaIcdComplianceSchema, default: () => ({}) },
  },
  { _id: false }
);


/* -------------------------------------------------------------------------- */
/* IMPORT AIR SCOPE                                                           */
/* Based on Focus CHECKLIST 55.pdf and CHECKLIST WITH BE 55.pdf (Job 55).     */
/* -------------------------------------------------------------------------- */

const ImportAirTransportSchema = new Schema(
  {
    igmNumber: nullableString,
    igmDate: nullableDate,
    inwardDate: nullableDate,
    portOfLoading: nullableString,
    portOfOrigin: nullableString,
    countryOfOrigin: nullableString,
    countryOfConsignment: nullableString,
    masterAirwayBillNumber: nullableString,
    masterAirwayBillDate: nullableDate,
    houseAirwayBillNumber: nullableString,
    houseAirwayBillDate: nullableDate,
    numberOfPackages: nullableNumber,
    packageUnit: nullableString,
    grossWeight: nullableNumber,
    grossWeightUnit: nullableString,
    marksAndNumbers: nullableString,
  },
  { _id: false }
);

const ImportAirDeclarationFlagsSchema = new Schema(
  {
    kachchaBillOfEntry: nullableString,
    greenChannel: nullableString,
    highSeaSale: nullableString,
    section48: nullableString,
    priorBillOfEntry: nullableString,
    firstCheck: nullableString,
    ucrNumber: nullableString,
    ucrType: nullableString,
    paymentMethodCode: nullableString,
    paymentMethodDescription: nullableString,
  },
  { _id: false }
);

const ImportAirDutySchema = new Schema(
  {
    dutyType: nullableString,
    notificationNumber: nullableString,
    notificationSerialNumber: nullableString,
    notificationLineReference: nullableString,
    rate: nullableNumber,
    amount: nullableNumber,
    currency: nullableString,
    // Keep the printed duty base and calculated amount independently.
    assessableValue: nullableNumber,
    calculationBase: nullableNumber,
  },
  { _id: false }
);

const ImportAirItemSchema = new Schema(
  {
    invoiceSerialNumber: nullableNumber,
    serialNumber: nullableNumber,
    ritc: nullableString,
    description: nullableString,
    rsp: nullableNumber,
    load: nullableNumber,
    provisionalFlag: nullableString,
    quantity: nullableNumber,
    quantityUnit: nullableString,
    // Focus prints a second quantity/UQC line for some tariff items
    // (for example, NOS as the commercial unit and KGS as the secondary unit).
    secondaryQuantity: nullableNumber,
    secondaryQuantityUnit: nullableString,
    endUse: nullableString,
    unitPrice: nullableNumber,
    unitPriceCurrency: nullableString,
    cth: nullableString,
    customsNotificationNumber: nullableString,
    customsNotificationSerialNumber: nullableString,
    customsDutyRate: nullableNumber,
    bcdAmount: nullableNumber,
    unit: nullableString,
    country: nullableString,
    assessableValue: nullableNumber,
    ceth: nullableString,
    exciseNotificationNumber: nullableString,
    exciseNotificationSerialNumber: nullableString,
    exciseDutyRate: nullableNumber,
    cvdAmount: nullableNumber,
    aidcCustoms: { type: ImportAirDutySchema, default: () => ({}) },
    socialWelfareSurcharge: { type: ImportAirDutySchema, default: () => ({}) },
    healthCessCustoms: { type: ImportAirDutySchema, default: () => ({}) },
    additionalDutyImports: { type: ImportAirDutySchema, default: () => ({}) },
    igst: { type: ImportAirDutySchema, default: () => ({}) },
    igstCess: { type: ImportAirDutySchema, default: () => ({}) },
    otherDuties: { type: [ImportAirDutySchema], default: [] },
  },
  { _id: false }
);

const ImportAirInvoiceSchema = new Schema(
  {
    invoiceSerialNumber: nullableNumber,
    invoiceNumber: nullableString,
    invoiceDate: nullableDate,
    invoiceValue: { type: MoneySchema, default: () => ({}) },
    termsOfInvoiceCode: nullableString,
    termsOfInvoiceDescription: nullableString,
    freight: { type: RateAmountSchema, default: () => ({}) },
    insurance: { type: RateAmountSchema, default: () => ({}) },
    load: { type: RateAmountSchema, default: () => ({}) },
    commission: { type: RateAmountSchema, default: () => ({}) },
    svbReferenceNumber: nullableString,
    svbReferenceDate: nullableDate,
    svbLoadAssessableValue: nullableNumber,
    svbLoadDuty: nullableNumber,
    customsHouse: nullableString,
    highSeaSaleLoadRate: nullableNumber,
    highSeaSaleLoadAmount: nullableNumber,
    miscellaneousCharges: { type: RateAmountSchema, default: () => ({}) },
    otherMiscellaneousCharges: { type: MoneySchema, default: () => ({}) },
    discount: { type: RateAmountSchema, default: () => ({}) },
    termsPlace: nullableString,
    aeoCode: nullableString,
    aeoCountry: nullableString,
    aeoRole: nullableString,
    buyerAndSellerRelated: nullableString,
    exchangeRates: { type: [ExchangeRateSchema], default: [] },
    supplier: { type: PartySchema, default: () => ({}) },
    items: { type: [ImportAirItemSchema], default: [] },
  },
  { _id: false }
);

const ImportAirDutySummaryLineSchema = new Schema(
  {
    dutyName: nullableString,
    amount: nullableNumber,
    currency: nullableString,
  },
  { _id: false }
);

const ImportAirDutySummarySchema = new Schema(
  {
    assessableValue: nullableNumber,

    // Named fields preserve every printed Focus summary row, including rows
    // that are zero or blank on a particular checklist.
    bcd: nullableNumber,
    cvd: nullableNumber,
    customsCvd: nullableNumber,
    antidumpingDuty: nullableNumber,
    cess: nullableNumber,
    tta: nullableNumber,
    healthDuty: nullableNumber,
    healthCess: nullableNumber,
    ncd: nullableNumber,
    adicCustoms: nullableNumber,
    adicSwc: nullableNumber,
    safeguardDuty: nullableNumber,
    schedule2SpecialExciseDuty: nullableNumber,
    gsia: nullableNumber,
    socialWelfareSurcharge: nullableNumber,
    additionalDuty: nullableNumber,
    svb: nullableNumber,
    igst: nullableNumber,
    igstCess: nullableNumber,
    healthCessCustoms: nullableNumber,
    adicExcise: nullableNumber,

    // Retain extensibility for any additional duty row introduced by a
    // later Focus template version without losing the named known fields.
    lines: { type: [ImportAirDutySummaryLineSchema], default: [] },
    totalDutyPayable: nullableNumber,
    totalDutyPayableInWords: nullableString,
  },
  { _id: false }
);

const ImportAirCommercialTaxSchema = new Schema(
  {
    state: nullableString,
    taxType: nullableString,
    registrationNumber: nullableString,
    igstAssessableValue: nullableNumber,
    igstAmount: nullableNumber,
    igstCessAmount: nullableNumber,
  },
  { _id: false }
);

const ImportAirReimportSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    shippingBillNumber: nullableString,
    shippingBillDate: nullableDate,
    portCode: nullableString,
    shippingBillInvoiceNumber: nullableString,
    shippingBillItemNumber: nullableNumber,
    notificationNumber: nullableString,
    notificationSerialNumber: nullableString,
    freight: nullableNumber,
    insurance: nullableNumber,
    customsDuty: nullableNumber,
    exciseDuty: nullableNumber,
  },
  { _id: false }
);

const ImportAirSbDutyNotificationSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    notificationNumberL: nullableString,
    notificationSerialNumberL: nullableString,
    dutyType: nullableString,
    additionalFlag: nullableString,
    notificationNumberE: nullableString,
    notificationSerialNumberE: nullableString,
    issuedBy: nullableString,
  },
  { _id: false }
);

const ImportAirStatementSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    declarationType: nullableString,
    declarationNumber: nullableString,
    declarationDate: nullableDate,
    statementType: nullableString,
    statementCode: nullableString,
    statementText: nullableString,
  },
  { _id: false }
);

const ImportAirSupportingDocumentSchema = new Schema(
  {
    invoiceNumber: nullableString,
    itemNumber: nullableNumber,
    chaLicenceNumber: nullableString,
    iec: nullableString,
    icegateId: nullableString,
    irnNumber: nullableString,
    documentNumber: nullableString,
    documentTypeCode: nullableString,
    documentTypeDescription: nullableString,
    placeOfIssue: nullableString,
    issuedDate: nullableDate,
    expiryDate: nullableDate,
    issuingParty: { type: PartySchema, default: () => ({}) },
    beneficiary: { type: PartySchema, default: () => ({}) },
  },
  { _id: false }
);

const ImportAirDeclarationSchema = new Schema(
  {
    entriesCorrectlyDeclared: { type: Boolean, default: null },
    rspTruthfullyDeclaredWhereApplicable: { type: Boolean, default: null },
    declarationText: { type: [String], default: [] },
    authorisedChaName: nullableString,
    chaSignatureReference: nullableString,
  },
  { _id: false }
);

const ImportAirScopeSchema = new Schema(
  {
    transport: { type: ImportAirTransportSchema, default: () => ({}) },
    declarationFlags: { type: ImportAirDeclarationFlagsSchema, default: () => ({}) },

    invoices: { type: [ImportAirInvoiceSchema], default: [] },
    dutySummary: { type: ImportAirDutySummarySchema, default: () => ({}) },

    commercialTaxDeclarations: { type: [ImportAirCommercialTaxSchema], default: [] },
    reimportDetails: { type: [ImportAirReimportSchema], default: [] },
    sbDutyIgstNotificationDetails: { type: [ImportAirSbDutyNotificationSchema], default: [] },
    statements: { type: [ImportAirStatementSchema], default: [] },
    supportingDocuments: { type: [ImportAirSupportingDocumentSchema], default: [] },

    declaration: { type: ImportAirDeclarationSchema, default: () => ({}) },
  },
  { _id: false }
);

/* -------------------------------------------------------------------------- */
/* RESERVED WORKFLOW SCOPES                                                   */
/* These will be expanded only after their own source documents are mapped.   */
/* -------------------------------------------------------------------------- */

const ReservedWorkflowScopeSchema = new Schema({}, { _id: false, strict: true });

const CustomsChecklistSchema = new Schema(
  {
    // Mandatory link: checklist cannot exist without an existing ERP Job.
    job: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
      index: true,
    },

    workflowScope: {
      type: String,
      enum: [
        "import_sea_icd",
        "import_air",
        "export_sea_icd",
        "export_air",
      ],
      required: true,
    },

    // Shared/global fields and workflow-specific data are deliberately
    // separated so future document scopes do not pollute one another.
    global: {
      type: GlobalScopeSchema,
      default: () => ({}),
    },

    importSeaIcd: {
      type: ImportSeaIcdScopeSchema,
      default: undefined,
    },

    // Reserved for subsequent document breakdowns.
    importAir: {
      type: ImportAirScopeSchema,
      default: undefined,
    },
    exportSeaIcd: {
      type: ReservedWorkflowScopeSchema,
      default: undefined,
    },
    exportAir: {
      type: ReservedWorkflowScopeSchema,
      default: undefined,
    },

    // Draft/checklist lifecycle only. Customs filing response fields belong
    // in their relevant workflow scope when the source template defines them.
    status: {
      type: String,
      enum: ["draft", "ready_for_review", "approved", "submitted", "returned", "completed"],
      default: "draft",
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, strict: true }
);

CustomsChecklistSchema.index({ job: 1, workflowScope: 1 });

export default mongoose.models.CustomsChecklist ||
  mongoose.model("CustomsChecklist", CustomsChecklistSchema);
