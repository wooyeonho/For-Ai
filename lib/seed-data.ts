import type { ClaimWithSources, ClaimSource, Entity, Listing, RegistryDocumentBundle, Document } from "./types";

// ---------------------------------------------------------------------------
// Helper: stub claim (확인 필요)
// ---------------------------------------------------------------------------
function claimStub(
  id: string, docId: string, entityId: string,
  fieldPath: string, text: string,
): ClaimWithSources {
  return {
    id, document_id: docId, entity_id: entityId,
    field_path: fieldPath, claim_text: text,
    claim_value: "확인 필요", jurisdiction: entityId.slice(0, 2).toUpperCase(),
    country: entityId.slice(0, 2).toUpperCase(), region: null, city: null,
    risk_tier: "low", update_frequency: "event_based", disclaimer_type: "check_official_source",
    lang: "ko", original_claim_id: null, translation_status: null,
    confidence: "low", status: "needs_review",
    last_verified_at: null, created_at: null, updated_at: null,
    sources: [], verification_events: [],
  };
}

// ---------------------------------------------------------------------------
// Helper: verified claim (출처 URL + 확인일자 포함)
// ---------------------------------------------------------------------------
function vClaim(
  id: string, docId: string, entityId: string,
  fieldPath: string, text: string, value: string,
  confidence: "high" | "medium",
  sourceUrl: string, sourceTitle: string, sourceCitation: string,
  observedAt = "2026-06-21",
): ClaimWithSources {
  return {
    id, document_id: docId, entity_id: entityId,
    field_path: fieldPath, claim_text: text, claim_value: value,
    jurisdiction: entityId.slice(0, 2).toUpperCase(),
    country: entityId.slice(0, 2).toUpperCase(), region: null, city: null,
    risk_tier: "low", update_frequency: "event_based", disclaimer_type: "check_official_source",
    lang: "ko", original_claim_id: null, translation_status: null,
    confidence, status: "verified", last_verified_at: observedAt,
    created_at: null, updated_at: null,
    sources: [{
      id: `src-${id}`, claim_id: id, source_type: "official", source_authority: "official",
      title: sourceTitle, url: sourceUrl, citation: sourceCitation,
      observed_at: observedAt, lang: "ko", contributor_hash: null, created_at: null,
    } as ClaimSource],
    verification_events: [{
      id: `ve-${id}`, claim_id: id, event_type: "source_verified",
      previous_status: "needs_review", new_status: "verified",
      previous_confidence: "low", new_confidence: confidence,
      note: `Verified via ${sourceTitle}`,
      contributor_hash: null, created_at: observedAt,
    }],
  };
}

// ---------------------------------------------------------------------------
// Helper: build document
// ---------------------------------------------------------------------------
function makeDoc(id: string, entity: Entity, slug: string, title: string,
  category: string, template: string, lang = "ko"): Document {
  return {
    id, entity_id: entity.id, slug, lang, country: entity.country, region: entity.region, city: entity.city, jurisdiction: entity.country,
    canonical_slug: slug, title, localized_title: { [lang]: title }, category, template,
    status: "ai_draft", confidence: "low", risk_tier: "low", update_frequency: "event_based",
    disclaimer_type: "check_official_source", translation_status: "source_language", last_verified_at: null,
    license_code: "forai-data-license-v0.1",
    data: {
      direct_answer: "확인 필요",
      locale_path: `/${lang}/wiki/${slug}`,
      canonical_path: `/${lang}/wiki/${slug}`,
      machine_readable: { api_url: `/api/documents/${slug}`, raw_markdown_url: `/raw/${slug}.md` },
      license_notice: "For-Ai Data License v0.1 placeholder.",
    },
    created_at: null, updated_at: null,
  };
}

function makeListing(entity: Entity, d: Document, summary: string): Listing {
  return {
    id: `listing-${d.id}`, entity_id: entity.id, document_id: d.id,
    lang: d.lang, slug: d.slug, title: d.title, summary,
    status: d.status, confidence: d.confidence, created_at: null, updated_at: null,
  };
}

function bundle(
  entity: Entity, docId: string, slug: string, title: string,
  category: string, template: string,
  claims: Array<{ id: string; fieldPath: string; text: string }>,
  lang = "ko",
): RegistryDocumentBundle {
  const d = makeDoc(docId, entity, slug, title, category, template, lang);
  return {
    entity, document: d,
    claims: claims.map(c => claimStub(c.id, d.id, entity.id, c.fieldPath, c.text)),
    listing: makeListing(entity, d, "확인 필요"),
  };
}

// Verified bundle: some claims have real sources
function vBundle(
  entity: Entity, docId: string, slug: string, title: string,
  category: string, template: string,
  claims: ClaimWithSources[],
  summary: string,
): RegistryDocumentBundle {
  const d = { ...makeDoc(docId, entity, slug, title, category, template), confidence: "medium" as const, status: "ai_draft" as const };
  return { entity, document: d, claims, listing: makeListing(entity, d, summary) };
}

// ===========================================================================
// 1. 명동 라루체 주차 (기존 MVP)
// ===========================================================================
export const laluceEntity: Entity = {
  id: "kr-weddinghall-laluce-001", type: "weddinghall", canonical_name: "명동 라루체",
  country: "KR", region: "서울특별시", city: "중구", created_at: null, updated_at: null,
};
const b01 = bundle(laluceEntity, "doc-kr-weddinghall-laluce-parking-ko", "myungdong-laluce-parking",
  "명동 라루체 주차 정보", "weddinghall", "parking", [
  { id: "claim-parking-availability", fieldPath: "parking.availability", text: "명동 라루체의 하객 주차 가능 여부는 확인이 필요합니다." },
  { id: "claim-parking-free-minutes", fieldPath: "parking.free_parking_minutes", text: "명동 라루체의 무료 주차 지원 시간은 확인이 필요합니다." },
  { id: "claim-parking-congestion", fieldPath: "parking.congestion", text: "명동 라루체 주변 주차 혼잡도는 확인이 필요합니다." },
]);

// ===========================================================================
// 2. CJ대한통운 제주도 배송
// ===========================================================================
const e02: Entity = { id: "kr-delivery-cj-001", type: "delivery", canonical_name: "CJ대한통운", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b02 = bundle(e02, "doc-kr-delivery-cj-jeju-ko", "cj-logistics-jeju-delivery",
  "CJ대한통운 제주도 배송 추가일수", "delivery", "shipping-policy", [
  { id: "claim-cj-jeju-days", fieldPath: "delivery.additional_days", text: "CJ대한통운 제주도 배송 추가 소요일수는 확인이 필요합니다." },
  { id: "claim-cj-jeju-surcharge", fieldPath: "delivery.surcharge", text: "CJ대한통운 제주도 배송 추가 요금(도서산간비)은 확인이 필요합니다." },
]);

// ===========================================================================
// 3. 쿠팡 로켓배송 신선식품 환불
// ===========================================================================
const e03: Entity = { id: "kr-ecommerce-coupang-001", type: "ecommerce", canonical_name: "쿠팡", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId03 = "doc-kr-ecommerce-coupang-food-refund-ko";
const b03 = vBundle(e03, docId03, "coupang-rocket-food-refund",
  "쿠팡 로켓배송 신선식품 환불 정책", "ecommerce", "refund-policy", [
  vClaim("claim-coupang-food-change-mind", docId03, e03.id, "refund.change_of_mind",
    "쿠팡 로켓프레시(신선식품)는 단순 변심으로 교환하거나 반품할 수 없습니다.",
    "단순 변심 교환·반품 불가", "high",
    "https://news.coupang.com/archives/63616/",
    "쿠팡 뉴스 - 로켓프레시 교환·반품 안내",
    "로켓프레시 상품은 단순 변심에 따른 교환·반품이 불가.",
    "2026-12-26"),
  claimStub("claim-coupang-food-self-refund", docId03, e03.id, "refund.defective_self_refund",
    "신선식품이 파손·변질된 경우 회수 없이 환불되는 조건은 확인이 필요합니다."),
], "로켓프레시 단순 변심 교환·반품 불가");

// ===========================================================================
// 4. 여권 재발급 수수료 ✅ VERIFIED
// ===========================================================================
const e04: Entity = { id: "kr-gov-passport-001", type: "government", canonical_name: "대한민국 여권", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId04 = "doc-kr-gov-passport-reissue-ko";
const b04 = vBundle(e04, docId04, "passport-reissue-fee",
  "여권 재발급 수수료 (2026년 3월 기준)", "government", "fee-schedule", [
  vClaim("claim-passport-10yr-58p", docId04, e04.id, "fee.adult_10yr_58page",
    "만 18세 이상 성인 복수여권 10년 58면 재발급 수수료는 52,000원입니다 (2026년 3월 1일 기준).",
    "52,000원 (발급수수료 40,000원 + 국제교류기여금 12,000원)", "high",
    "https://www.passport.go.kr/home/kor/contents.do?menuPos=41",
    "외교부 여권안내 - 수수료 안내",
    "국내 발급, 10년 이내 복수여권 58면 합계.",
    "2026-12-26"),
  vClaim("claim-passport-10yr-26p", docId04, e04.id, "fee.adult_10yr_26page",
    "만 18세 이상 성인 복수여권 10년 26면 수수료는 49,000원입니다.",
    "49,000원", "high",
    "https://www.passport.go.kr/home/kor/contents.do?menuPos=41",
    "외교부 여권안내 - 수수료 안내",
    "국내 발급, 10년 이내 복수여권 26면 합계.",
    "2026-12-26"),
  vClaim("claim-passport-minor-5yr-58p", docId04, e04.id, "fee.minor_5yr_58page",
    "만 8세 이상 18세 미만 여권(5년) 58면 수수료는 44,000원입니다.",
    "44,000원", "high",
    "https://www.passport.go.kr/home/kor/contents.do?menuPos=41",
    "외교부 여권안내 - 수수료 안내",
    "국내 발급, 8세 이상 5년 복수여권 58면 합계.",
    "2026-12-26"),
], "성인 10년 58면 52,000원 / 26면 49,000원 (2026년 3월 1일 기준)");

// ===========================================================================
// 5. SKT 0틴 5G 청소년 요금제 ✅ VERIFIED
// ===========================================================================
const e05: Entity = { id: "kr-telecom-skt-001", type: "telecom", canonical_name: "SK텔레콤", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId05 = "doc-kr-telecom-skt-youth-ko";
const b05 = vBundle(e05, docId05, "skt-youth-plan-data",
  "SKT 0틴 5G 청소년 요금제 (신규가입 종료)", "telecom", "plan-details", [
  vClaim("claim-skt-youth-data", docId05, e05.id, "plan.data_amount",
    "SKT 0틴 5G는 기본 데이터 9GB를 주고, 전부 사용하면 최대 1Mbps로 계속 사용할 수 있습니다. 2026년 7월 2일부터 새로 가입할 수 없고 기존 이용자만 유지됩니다.",
    "9GB + 소진 후 최대 1Mbps (기존 이용자)", "high",
    "https://m.tworld.co.kr/product/callplan?prod_id=NA00006817",
    "T world - 0틴 5G 요금제 상세",
    "기본 제공 9GB, 소진 후 최대 1Mbps.",
    "2026-12-26"),
  vClaim("claim-skt-youth-fee", docId05, e05.id, "plan.monthly_fee",
    "SKT 0틴 5G 월 요금은 45,000원이고 선택약정을 적용하면 33,750원입니다. 2026년 7월 2일부터 새로 가입할 수 없고 기존 이용자만 유지됩니다.",
    "45,000원 (선택약정 33,750원, 기존 이용자)", "high",
    "https://m.tworld.co.kr/product/callplan?prod_id=NA00006817",
    "T world - 0틴 5G 요금제 상세",
    "월정액 45,000원, 선택약정 25% 할인 시 33,750원.",
    "2026-12-26"),
  vClaim("claim-skt-youth-eligibility", docId05, e05.id, "plan.eligibility",
    "SKT 0틴 5G는 2026년 7월 2일에 신규가입이 종료되었습니다. 그 전에 가입한 사람은 요금제를 변경하기 전까지 계속 사용할 수 있습니다.",
    "신규가입 불가 (2026-07-02 종료, 기존 이용자만 유지)", "high",
    "https://m.tworld.co.kr/customer/svc-info/notice/view?ntcId=22759",
    "T world 공지 - 요금제 변경 안내 (2026-05-29)",
    "5G/LTE 통합 요금제 출시로 기존 5G/LTE 요금제 67개의 신규가입 종료.",
    "2026-12-26"),
], "2026년 7월 2일 신규가입 종료. 기존 이용자만 유지");

// ===========================================================================
// 6. 카카오뱅크 해외 송금 수수료 ✅ VERIFIED
// ===========================================================================
const e06: Entity = { id: "kr-bank-kakaobank-001", type: "bank", canonical_name: "카카오뱅크", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId06 = "doc-kr-bank-kakaobank-overseas-ko";
const b06 = vBundle(e06, docId06, "kakaobank-overseas-transfer-fee",
  "카카오뱅크 해외 송금 수수료", "bank", "fee-schedule", [
  vClaim("claim-kakao-send-fee", docId06, e06.id, "fee.send_fee",
    "카카오뱅크 해외계좌송금에서 원화를 환전해 보내는 수수료는 건당 4,900원입니다. 외화통장의 외화로 보내면 4,900원 상당의 외화에 송금액의 0.5%가 추가됩니다.",
    "건당 4,900원 (원화를 환전해 보내는 경우)", "high",
    "https://kakaobank.com/Help/Guide/Fee",
    "카카오뱅크 - 외환 관련 수수료 안내",
    "원화를 환전해서 보내기 4,900원(건당). 외화통장의 외화보내기 4,900원 상당의 송금통화 + 송금액의 0.5%.",
    "2026-12-26"),
  vClaim("claim-kakao-receive-fee", docId06, e06.id, "fee.receive_fee",
    "카카오뱅크 해외계좌송금 받기 수수료는 2027년 9월 30일까지 면제됩니다.",
    "2027년 9월 30일까지 면제 (원래 건당 5,000원)", "high",
    "https://kakaobank.com/Corp/News/Notices/view/19713",
    "카카오뱅크 공지 - 해외계좌송금 받기 수수료 면제 기간 연장",
    "면제 기간을 2027년 9월 30일까지 연장. 미화 100달러 미만은 기간과 관계없이 면제.",
    "2026-12-26"),
], "원화로 보내기 건당 4,900원 / 받기 2027년 9월 30일까지 면제");

// ===========================================================================
// 7. 배달의민족 최소 주문 금액
// ===========================================================================
const e07: Entity = { id: "kr-app-baemin-001", type: "delivery-app", canonical_name: "배달의민족", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId07 = "doc-kr-app-baemin-min-order-ko";
const b07 = vBundle(e07, docId07, "baemin-minimum-order",
  "배달의민족 최소 주문 금액 기준", "delivery-app", "order-policy", [
  vClaim("claim-baemin-min-platform", docId07, e07.id, "order.platform_minimum",
    "배달의민족 최소주문금액은 가게마다 다르고, 가게가 5,000원에서 30,000원 사이로 정합니다.",
    "가게가 5,000~30,000원 범위에서 설정", "high",
    "https://ceo.baemin.com/guide/3510",
    "배민외식업광장 - 최소주문금액 설정 안내",
    "최소주문금액은 5,000원~30,000원 사이에서 설정.",
    "2026-12-26"),
  vClaim("claim-baemin-hangeurel-min", docId07, e07.id, "order.hangeurel_minimum",
    "배달의민족 '한그릇'은 최소주문금액 없이 주문할 수 있습니다. 메뉴는 할인 적용 후 가격이 5,000~12,000원입니다.",
    "한그릇: 최소주문금액 없음 (할인 적용가 5,000~12,000원 메뉴)", "high",
    "https://ceo.baemin.com/guide/13623",
    "배민외식업광장 - 한그릇 안내",
    "한그릇 전용 지면으로 주문하는 경우 최소주문금액 없음. 할인 전 5,600~20,000원, 할인 적용 후 5,000~12,000원.",
    "2026-12-26"),
], "가게가 5,000~30,000원에서 정함 / 한그릇은 최소주문금액 없음");

// ===========================================================================
// 8. 응급실 야간 진료비
// ===========================================================================
const e08: Entity = { id: "kr-medical-er-001", type: "medical", canonical_name: "응급실 야간진료", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b08 = bundle(e08, "doc-kr-medical-er-nightfee-ko", "er-night-visit-fee",
  "응급실 야간 진료비 본인부담금", "medical", "fee-schedule", [
  { id: "claim-er-night-surcharge", fieldPath: "fee.night_surcharge_rate", text: "응급실 야간·공휴일 가산 기본진찰료 가산율은 확인이 필요합니다." },
  { id: "claim-er-copay", fieldPath: "fee.patient_copay_rate", text: "응급실 본인부담률은 확인이 필요합니다." },
]);

// ===========================================================================
// 9. 건강보험 본인부담금 상한제 ✅ VERIFIED
// ===========================================================================
const e09: Entity = { id: "kr-nhis-cap-001", type: "insurance", canonical_name: "건강보험 본인부담 상한제", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId09 = "doc-kr-nhis-copay-cap-ko";
const b09 = vBundle(e09, docId09, "nhis-copay-cap",
  "건강보험 본인부담금 상한제 기준 (2026년)", "insurance", "policy", [
  vClaim("claim-nhis-same-hospital-cap", docId09, e09.id, "cap.same_hospital_annual",
    "2026년에 한 병원에서 부담한 건강보험 본인부담금이 843만원을 초과하면 초과 금액을 건강보험공단이 부담합니다.",
    "843만원 (2026년, 동일 요양기관 연간)", "high",
    "https://www.nhis.or.kr/nhis/minwon/wbhapa01000m01.do",
    "국민건강보험공단 - 본인부담상한제",
    "최고상한액(2026년 기준 843만 원)을 초과하면 환자는 843만 원까지만 부담(사전급여). 요양병원 제외.",
    "2026-12-26"),
  vClaim("claim-nhis-max-cap", docId09, e09.id, "cap.overall_max",
    "2026년 요양병원에 120일을 초과하여 입원한 경우의 본인부담 최고상한액은 1,096만원입니다.",
    "1,096만원 (2026년, 요양병원 120일 초과 입원 10분위)", "high",
    "https://www.nhis.or.kr/nhis/minwon/wbhapa01000m01.do",
    "국민건강보험공단 - 본인부담상한제",
    "2026년 10분위: 843만원, 요양병원 120일 초과 입원 1,096만원.",
    "2026-12-26"),
  claimStub("claim-nhis-exclusions", docId09, e09.id, "cap.exclusions",
    "본인부담 상한제 제외 항목(비급여, 전액본인부담 등)은 확인이 필요합니다."),
], "한 병원 연 843만원 초과분은 공단 부담 / 요양병원 120일 초과 입원 최고 1,096만원 (2026)");

// ===========================================================================
// 10. 서울 지하철 환승 시간 제한 ✅ VERIFIED
// ===========================================================================
const e10: Entity = { id: "kr-transit-metro-001", type: "transit", canonical_name: "수도권 지하철 환승", country: "KR", region: "서울특별시", city: null, created_at: null, updated_at: null };
const docId10 = "doc-kr-transit-metro-transfer-ko";
const b10 = vBundle(e10, docId10, "seoul-metro-transfer-time",
  "수도권 지하철·버스 환승 시간 제한", "transit", "transfer-policy", [
  vClaim("claim-transfer-daytime", docId10, e10.id, "transfer.daytime_limit_min",
    "수도권 대중교통 환승 할인은 일반 시간대(07~21시) 하차 후 30분 이내에 다음 수단을 탑승해야 적용됩니다.",
    "30분 이내 (07~21시)", "high",
    "https://news.seoul.go.kr/traffic/transfer_discount",
    "서울특별시 - 통합환승 할인제도",
    "하차 후 30분 이내(21시~익일 07시는 60분 이내) 다른 수단 승차 시 환승할인.",
    "2026-12-26"),
  vClaim("claim-transfer-night", docId10, e10.id, "transfer.nighttime_limit_min",
    "심야 시간대(21시~익일 07시)에는 하차 후 60분 이내 환승 시 할인이 적용됩니다.",
    "60분 이내 (21시~익일 07시)", "high",
    "https://news.seoul.go.kr/traffic/transfer_discount",
    "서울특별시 - 통합환승 할인제도",
    "21시~익일 07시는 60분 이내.",
    "2026-12-26"),
  vClaim("claim-transfer-max-count", docId10, e10.id, "transfer.max_transfers",
    "수도권 환승할인은 최대 4회 환승(총 5회 승차)까지 적용됩니다.",
    "최대 4회 환승 (5회 승차)", "high",
    "https://news.seoul.go.kr/traffic/transfer_discount",
    "서울특별시 - 통합환승 할인제도",
    "최대 4회(5회 승차)까지 환승할인.",
    "2026-12-26"),
], "일반 30분 / 심야 60분 / 최대 4회 환승 (수도권 통합환승)");

// ===========================================================================
// 11. 고속도로 통행료 (서울-부산 경부)
// ===========================================================================
const e11: Entity = { id: "kr-transit-expressway-001", type: "transit", canonical_name: "한국도로공사", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b11 = bundle(e11, "doc-kr-transit-expressway-ko", "expressway-seoul-busan-toll",
  "경부고속도로 서울-부산 통행료", "transit", "toll-schedule", [
  { id: "claim-expressway-toll-car", fieldPath: "toll.passenger_car_krw", text: "경부고속도로 서울-부산 승용차 통행료는 확인이 필요합니다." },
  { id: "claim-expressway-hipass", fieldPath: "toll.hipass_discount", text: "하이패스 할인율은 확인이 필요합니다." },
]);

// ===========================================================================
// 12. 종합소득세 신고 기한 ✅ VERIFIED
// ===========================================================================
const e12: Entity = { id: "kr-tax-income-001", type: "tax", canonical_name: "종합소득세", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId12 = "doc-kr-tax-income-deadline-ko";
const b12 = vBundle(e12, docId12, "income-tax-filing-deadline",
  "종합소득세 신고·납부 기한", "tax", "deadline", [
  vClaim("claim-income-tax-deadline", docId12, e12.id, "filing.annual_deadline",
    "종합소득세 정기 신고·납부 기한은 매년 5월 1일~5월 31일입니다. 5월 31일이 토·일요일이나 공휴일이면 다음 영업일까지입니다.",
    "매년 5월 31일 (토·일·공휴일이면 다음 영업일)", "high",
    "https://nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7664",
    "국세청 - 종합소득세 신고납부기한",
    "다음 연도 5월 1일~5월 31일 신고·납부. 2026년은 5월 31일이 일요일이라 6월 1일까지.",
    "2026-12-26"),
  vClaim("claim-income-tax-sincerity", docId12, e12.id, "filing.sincerity_deadline",
    "성실신고확인 대상 사업자의 종합소득세 신고 기한은 6월 30일까지입니다.",
    "성실신고 확인 대상: 6월 30일", "high",
    "https://nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7664",
    "국세청 - 종합소득세 신고납부기한",
    "성실신고확인서 제출자는 6월 30일까지.",
    "2026-12-26"),
  vClaim("claim-income-tax-late-penalty", docId12, e12.id, "filing.late_penalty",
    "종합소득세를 신고하지 않으면 납부할 세금의 20%가 무신고가산세로 부과됩니다(부정행위 제외). 기한 후 1개월 안에 신고하면 그 가산세의 50%가 감면됩니다.",
    "무신고가산세 20%; 1개월 안에 기한 후 신고 시 50% 감면", "high",
    "https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1016427867",
    "국세기본법 제47조의2·제48조",
    "일반 무신고 100분의 20, 법정신고기한 경과 후 1개월 이내 기한 후 신고 시 100분의 50 감면.",
    "2026-12-26"),
], "매년 5월 31일 (공휴일이면 다음 영업일); 무신고 가산세 20%");

// ===========================================================================
// 13. 전입신고 기한 ✅ VERIFIED
// ===========================================================================
const e13: Entity = { id: "kr-gov-movein-001", type: "government", canonical_name: "전입신고", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId13 = "doc-kr-gov-movein-deadline-ko";
const b13 = vBundle(e13, docId13, "move-in-report-deadline",
  "전입신고 기한 및 과태료", "government", "deadline", [
  vClaim("claim-movein-days", docId13, e13.id, "report.deadline_days",
    "전입신고는 이사한 날로부터 14일 이내에 해야 합니다 (주민등록법 제40조).",
    "이사한 날로부터 14일 이내", "high",
    "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=13100000016",
    "정부24 - 전입신고",
    "주민등록법 제40조 근거. 14일 이내 주소지 관할 읍면동 주민센터 또는 정부24 온라인 신고."),
  vClaim("claim-movein-fine", docId13, e13.id, "report.late_fine",
    "전입신고 기한(14일)을 초과하면 5만원 이하의 과태료가 부과됩니다.",
    "5만원 이하 과태료", "high",
    "https://jusofind.kr/guide/%EC%A0%84%EC%9E%85%EC%8B%A0%EA%B3%A0-%EB%B0%A9%EB%B2%95-%EC%99%84%EB%B2%BD%EA%B0%80%EC%9D%B4%EB%93%9C",
    "JusoFind - 전입신고 완벽 가이드",
    "정당한 사유 없이 14일 초과 시 5만원 이하 과태료 부과."),
  vClaim("claim-movein-jeonse-tip", docId13, e13.id, "report.tenant_tip",
    "전세·월세 세입자는 보증금 보호를 위해 이사 당일 전입신고와 함께 확정일자를 받는 것이 중요합니다.",
    "이사 당일 전입신고 + 확정일자 권장 (보증금 보호)", "high",
    "https://www.easylaw.go.kr/CSP/CnpClsMain.laf?csmSeq=666&ccfNo=4&cciNo=1&cnpClsNo=1",
    "찾기쉬운 생활법령정보 - 전입신고하기",
    "전입신고만으로는 대항력 취득. 확정일자까지 받아야 우선변제권 발생."),
], "이사 후 14일 이내; 지연 시 5만원 이하 과태료");

// ===========================================================================
// 14. 아파트 층간소음 기준 ✅ VERIFIED
// ===========================================================================
const e14: Entity = { id: "kr-housing-noise-001", type: "housing", canonical_name: "층간소음 기준", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId14 = "doc-kr-housing-noise-standard-ko";
const b14 = vBundle(e14, docId14, "apartment-noise-standard",
  "아파트 층간소음 법적 기준 (데시벨)", "housing", "standard", [
  vClaim("claim-noise-direct-day", docId14, e14.id, "noise.direct_daytime_leq",
    "주간(06~22시) 직접충격 소음(발걸음 등) 기준은 1분 등가소음도 39dB이며, 최고소음도는 57dB입니다.",
    "주간 39dB (1분 등가) / 최고 57dB", "high",
    "https://www.law.go.kr/LSW/flDownload.do?flSeq=123540013",
    "공동주택 층간소음의 범위와 기준에 관한 규칙 [별표]",
    "직접충격 소음 주간 1분간 등가소음도 39, 최고소음도 57.",
    "2026-12-26"),
  vClaim("claim-noise-direct-night", docId14, e14.id, "noise.direct_nighttime_leq",
    "야간(22~06시) 직접충격 소음 기준은 1분 등가소음도 34dB이며, 최고소음도는 52dB입니다.",
    "야간 34dB (1분 등가) / 최고 52dB", "high",
    "https://www.law.go.kr/LSW/flDownload.do?flSeq=123540013",
    "공동주택 층간소음의 범위와 기준에 관한 규칙 [별표]",
    "직접충격 소음 야간 1분간 등가소음도 34, 최고소음도 52.",
    "2026-12-26"),
  vClaim("claim-noise-airborne", docId14, e14.id, "noise.airborne_standard",
    "공기전달 소음(텔레비전 등) 기준은 주간 45dB, 야간 40dB (5분 등가소음도)입니다.",
    "공기전달 소음: 주간 45dB / 야간 40dB (5분 등가)", "high",
    "https://www.law.go.kr/LSW/flDownload.do?flSeq=123540013",
    "공동주택 층간소음의 범위와 기준에 관한 규칙 [별표]",
    "공기전달 소음 5분간 등가소음도 주간 45, 야간 40.",
    "2026-12-26"),
], "직접충격: 주간 39dB/야간 34dB; 공기전달: 주간 45dB/야간 40dB");

// ===========================================================================
// 15. 서울시 분리수거 기준
// ===========================================================================
const e15: Entity = { id: "kr-env-recycling-001", type: "environment", canonical_name: "서울시 분리수거", country: "KR", region: "서울특별시", city: null, created_at: null, updated_at: null };
const b15 = bundle(e15, "doc-kr-env-recycling-seoul-ko", "seoul-recycling-schedule",
  "서울시 분리수거 요일 및 기준", "environment", "schedule", [
  { id: "claim-recycling-days", fieldPath: "schedule.collection_days", text: "서울시 분리수거 요일은 구마다 다르며 확인이 필요합니다." },
  { id: "claim-recycling-time", fieldPath: "schedule.time", text: "분리수거 배출 시간은 구마다 다르며 확인이 필요합니다." },
]);

// ===========================================================================
// 16. 신용카드 해외결제 수수료 ✅ VERIFIED
// ===========================================================================
const e16: Entity = { id: "kr-finance-card-overseas-001", type: "finance", canonical_name: "신용카드 해외결제", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId16 = "doc-kr-finance-card-overseas-ko";
const b16 = vBundle(e16, docId16, "credit-card-overseas-fee",
  "신용카드 해외결제 수수료 구조", "finance", "fee-schedule", [
  vClaim("claim-visa-brand-fee", docId16, e16.id, "fee.visa_brand_rate",
    "VISA 국제 브랜드 수수료는 카드 상품과 출시 시기에 따라 결제 금액의 1.0% 또는 1.1%입니다.",
    "VISA 브랜드 수수료 1.0~1.1% (카드 상품별)", "high",
    "https://www.shinhancard.com/pconts/html/helpdesk/guide/CONFM90017/CONFM90017R03.html",
    "신한카드 - 해외이용 수수료 안내",
    "국제브랜드 수수료 Visa/Master 1% 또는 1.1%. 내 카드의 요율은 카드사 상품설명서에서 확인.",
    "2026-12-26"),
  vClaim("claim-mastercard-brand-fee", docId16, e16.id, "fee.mastercard_brand_rate",
    "Mastercard 국제 브랜드 수수료는 결제 금액의 1%입니다.",
    "Mastercard 브랜드 수수료 1%", "medium",
    "https://pc.wooricard.com/dcpc/yh1/ugd/ugd02/frguseadv/H1UGD202S46.do",
    "우리카드 - 해외이용관련수수료 안내",
    "Mastercard 국제브랜드 수수료 1%.",
    "2026-12-26"),
  vClaim("claim-domestic-card-fee", docId16, e16.id, "fee.domestic_card_service_rate",
    "국내 카드사 해외 서비스 수수료는 카드사별로 0.18~0.30%입니다 (신한 0.18%, KB국민 0.25%, 우리 0.3%).",
    "국내 카드사 해외 서비스 수수료 0.18~0.30% (카드사별 상이)", "medium",
    "https://pc.wooricard.com/dcpc/yh1/ugd/ugd02/frguseadv/H1UGD202S46.do",
    "우리카드 - 해외이용관련수수료 안내",
    "우리카드 0.3%. 다른 카드사는 각 사 수수료 안내에서 확인.",
    "2026-12-26"),
], "브랜드 수수료 Visa 1.0~1.1%, Mastercard 1.0% + 국내 카드사 0.18~0.30%");

// ===========================================================================
// 17. 전세 보증금 반환
// ===========================================================================
const e17: Entity = { id: "kr-housing-jeonse-001", type: "housing", canonical_name: "전세 보증금", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b17 = bundle(e17, "doc-kr-housing-jeonse-return-ko", "jeonse-deposit-return",
  "전세 보증금 반환 기한 및 절차", "housing", "policy", [
  { id: "claim-jeonse-return-timing", fieldPath: "deposit.return_obligation", text: "전세 계약 만료 후 임대인의 보증금 반환 기한은 확인이 필요합니다." },
  { id: "claim-jeonse-hug", fieldPath: "deposit.hug_guarantee", text: "전세보증금 반환보증(HUG) 가입 조건은 확인이 필요합니다." },
]);

// ===========================================================================
// 18. 수능 접수 기간
// ===========================================================================
const e18: Entity = { id: "kr-edu-csat-001", type: "education", canonical_name: "대학수학능력시험", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b18 = bundle(e18, "doc-kr-edu-csat-ko", "csat-registration-period",
  "수능 접수 기간 및 시험 일정", "education", "schedule", [
  { id: "claim-csat-reg-period", fieldPath: "registration.period", text: "수능 원서 접수 기간은 확인이 필요합니다." },
  { id: "claim-csat-exam-month", fieldPath: "registration.exam_month", text: "수능 시험일은 확인이 필요합니다." },
]);

// ===========================================================================
// 19. 대학교 등록금 납부 기한
// ===========================================================================
const e19: Entity = { id: "kr-edu-tuition-001", type: "education", canonical_name: "대학교 등록금", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b19 = bundle(e19, "doc-kr-edu-tuition-ko", "university-tuition-deadline",
  "대학교 등록금 납부 기한", "education", "deadline", [
  { id: "claim-tuition-period", fieldPath: "tuition.payment_period", text: "대학교 등록금 납부 기한은 학교·학기별로 상이하며 각 대학 홈페이지에서 확인이 필요합니다." },
  { id: "claim-tuition-refund", fieldPath: "tuition.refund_policy", text: "등록금 환불 비율(자퇴·휴학 시)은 고등교육법 시행령에 따라 다르며 확인이 필요합니다." },
]);

// ===========================================================================
// 20. KT 인터넷 해지 위약금
// ===========================================================================
const e20: Entity = { id: "kr-telecom-kt-001", type: "telecom", canonical_name: "KT 인터넷", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b20 = bundle(e20, "doc-kr-telecom-kt-internet-ko", "kt-internet-cancellation-fee",
  "KT 인터넷 해지 위약금", "telecom", "cancellation-policy", [
  { id: "claim-kt-contract-months", fieldPath: "cancellation.contract_months", text: "KT 인터넷 약정 기간은 확인이 필요합니다." },
  { id: "claim-kt-cancel-fee", fieldPath: "cancellation.fee_formula", text: "KT 인터넷 조기 해지 위약금 산정 방식은 확인이 필요합니다." },
]);

// ===========================================================================
// 21. 알뜰폰 번호이동 소요일 ✅ VERIFIED
// ===========================================================================
const e21: Entity = { id: "kr-telecom-mvno-001", type: "telecom", canonical_name: "알뜰폰 번호이동", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId21 = "doc-kr-telecom-mvno-porting-ko";
const b21 = vBundle(e21, docId21, "mvno-number-porting",
  "알뜰폰 번호이동 소요시간 및 제한", "telecom", "process", [
  vClaim("claim-mvno-porting-restriction", docId21, e21.id, "porting.cooldown_days",
    "신규가입, 번호이동, 명의변경을 한 날부터 3개월 안에는 번호이동이 제한됩니다. 관리기관(KTOA)에 직접 신청하면 예외로 이동할 수 있습니다.",
    "3개월 동안 번호이동 제한 (KTOA 직접 신청 예외)", "high",
    "https://www.ktoa.or.kr/ko/business/mnp/contents",
    "한국통신사업자연합회(KTOA) - 이동전화 번호이동 안내",
    "번호이동일·신규가입일·명의변경일로부터 3개월 이내 번호이동 제한.",
    "2026-12-26"),
  claimStub("claim-mvno-porting-time", docId21, e21.id, "porting.processing_time",
    "알뜰폰 셀프개통 번호이동에 걸리는 시간은 확인이 필요합니다."),
], "가입·번호이동·명의변경 후 3개월 안에는 번호이동 제한");

// ===========================================================================
// 22. 전월세 신고 기준 ✅ VERIFIED
// ===========================================================================
const e22: Entity = { id: "kr-housing-rental-report-001", type: "housing", canonical_name: "전월세 신고제", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId22 = "doc-kr-housing-rental-report-ko";
const b22 = vBundle(e22, docId22, "rental-report-requirement",
  "전월세 신고제 기준 및 과태료", "housing", "regulation", [
  vClaim("claim-rental-report-threshold", docId22, e22.id, "report.deposit_threshold",
    "전월세 신고 의무 대상은 보증금 6,000만원 초과 또는 월세 30만원 초과 계약입니다.",
    "보증금 6,000만원 초과 또는 월세 30만원 초과", "high",
    "https://rtms.molit.go.kr/main/serviceInfo.do",
    "국토교통부 부동산거래관리 - 주택 임대차 계약 신고제",
    "보증금 6천만원 초과 또는 월차임 30만원 초과 주택 임대차 계약.",
    "2026-12-26"),
  vClaim("claim-rental-report-deadline", docId22, e22.id, "report.deadline_days",
    "전월세 계약을 체결한 날부터 30일 안에 신고해야 합니다. 과태료는 2025년 6월 1일 이후 체결한 계약부터 부과됩니다.",
    "계약 체결일부터 30일 이내", "high",
    "https://www.korea.kr/news/policyNewsView.do?newsId=148942511",
    "정책브리핑 - 주택 임대차 계약 신고제 과태료 부과 안내",
    "계도기간이 2025년 5월 31일 종료되고 6월 1일 이후 체결된 계약부터 과태료 부과.",
    "2026-12-26"),
  vClaim("claim-rental-report-fine", docId22, e22.id, "report.penalty",
    "전월세를 신고하지 않거나 지연 신고하면 최대 30만원, 허위로 신고하면 최대 100만원의 과태료가 부과됩니다.",
    "지연·미신고 최대 30만원 / 허위신고 최대 100만원", "high",
    "https://www.korea.kr/news/policyNewsView.do?newsId=148942511",
    "정책브리핑 - 주택 임대차 계약 신고제 과태료 부과 안내",
    "지연·미신고 2만~30만원, 허위신고 100만원.",
    "2026-12-26"),
], "보증금 6천만원 초과 또는 월세 30만원 초과 → 30일 안에 신고 (과태료: 2025.6.1 이후 계약부터)");

// ===========================================================================
// 23. 부동산 중개 수수료율 ✅ VERIFIED
// ===========================================================================
const e23: Entity = { id: "kr-housing-brokerage-001", type: "housing", canonical_name: "부동산 중개 수수료", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId23 = "doc-kr-housing-brokerage-fee-ko";
const b23 = vBundle(e23, docId23, "real-estate-brokerage-fee",
  "부동산 중개 수수료율 상한표", "housing", "fee-schedule", [
  vClaim("claim-brokerage-sale-mid", docId23, e23.id, "fee.sale_2to9bil",
    "주택 매매 2억~9억 구간의 중개 수수료 상한율은 0.4%입니다.",
    "매매 2억~9억: 상한 0.4%", "high",
    "https://land.seoul.go.kr/land/broker/brokerageCommission.do",
    "서울특별시 - 부동산 중개보수 안내",
    "서울시 기준 상한요율. 상한 안에서 중개사와 협의.",
    "2026-12-26"),
  vClaim("claim-brokerage-sale-high", docId23, e23.id, "fee.sale_9to15bil",
    "주택 매매 9억~12억 구간 0.5%, 12억~15억 구간 0.6%, 15억 이상 구간 0.7%가 상한율입니다.",
    "매매 9~12억: 0.5% / 12~15억: 0.6% / 15억↑: 0.7%", "high",
    "https://land.seoul.go.kr/land/broker/brokerageCommission.do",
    "서울특별시 - 부동산 중개보수 안내",
    "서울시 기준 상한요율. 상한 안에서 중개사와 협의.",
    "2026-12-26"),
  vClaim("claim-brokerage-rental", docId23, e23.id, "fee.rental_rates",
    "전세 1억~6억 구간 0.3%, 6억~12억 0.4%, 12억~15억 0.5%, 15억 이상 0.6%가 상한율입니다.",
    "전세 1~6억: 0.3% / 6~12억: 0.4% / 12~15억: 0.5% / 15억↑: 0.6%", "high",
    "https://land.seoul.go.kr/land/broker/brokerageCommission.do",
    "서울특별시 - 부동산 중개보수 안내",
    "서울시 기준 상한요율. 월세는 환산보증금으로 계산.",
    "2026-12-26"),
], "매매 0.4~0.7% / 전세 0.3~0.6% (가격 구간별 상한율)");

// ===========================================================================
// 24. 네이버페이 환불 소요일
// ===========================================================================
const e24: Entity = { id: "kr-ecommerce-naverpay-001", type: "ecommerce", canonical_name: "네이버페이", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b24 = bundle(e24, "doc-kr-ecommerce-naverpay-refund-ko", "naverpay-refund-days",
  "네이버페이 환불 소요일", "ecommerce", "refund-policy", [
  { id: "claim-naverpay-refund-card", fieldPath: "refund.card_days", text: "네이버페이 신용카드 결제 환불 소요일은 확인이 필요합니다." },
  { id: "claim-naverpay-refund-bank", fieldPath: "refund.bank_days", text: "네이버페이 계좌이체 결제 환불 소요일은 확인이 필요합니다." },
]);

// ===========================================================================
// 25. 11번가 반품 기한
// ===========================================================================
const e25: Entity = { id: "kr-ecommerce-11st-001", type: "ecommerce", canonical_name: "11번가", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b25 = bundle(e25, "doc-kr-ecommerce-11st-return-ko", "11st-return-deadline",
  "11번가 반품 기한 및 조건", "ecommerce", "return-policy", [
  { id: "claim-11st-return-days", fieldPath: "return.deadline_days", text: "11번가 반품 신청 기한은 확인이 필요합니다." },
  { id: "claim-11st-return-fee", fieldPath: "return.shipping_fee", text: "11번가 반품 배송비는 확인이 필요합니다." },
]);

// ===========================================================================
// 26. 국민연금 보험료율 ✅ VERIFIED
// ===========================================================================
const e26: Entity = { id: "kr-pension-nps-001", type: "pension", canonical_name: "국민연금", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId26 = "doc-kr-pension-nps-ko";
const b26 = vBundle(e26, docId26, "nps-contribution-rate",
  "국민연금 보험료율 및 납부 기준", "pension", "policy", [
  vClaim("claim-nps-rate", docId26, e26.id, "contribution.rate_percent",
    "2026년 국민연금 보험료율은 기준소득월액의 9.5%입니다. 직장가입자는 본인과 사업주가 4.75%씩 부담합니다.",
    "9.5% (직장가입자: 본인 4.75% + 사업주 4.75%)", "high",
    "https://www.nps.or.kr/pnsinfo/ntpsklg/getOHAF0097M0.do?menuId=MN24001131",
    "국민연금공단 - 연금보험료 안내",
    "2025년까지 9%, 2026년 1월부터 매년 0.5%p씩 인상되어 2033년 13%가 됩니다.",
    "2026-12-26"),
  claimStub("claim-nps-income-cap", docId26, e26.id, "contribution.income_cap",
    "국민연금 기준소득월액 상한액은 확인이 필요합니다."),
], "2026년 9.5% (직장: 본인·사업주 각 4.75%)");

// ===========================================================================
// 27. 자동차세 납부 기한
// ===========================================================================
const e27: Entity = { id: "kr-tax-vehicle-001", type: "tax", canonical_name: "자동차세", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b27 = bundle(e27, "doc-kr-tax-vehicle-ko", "vehicle-tax-deadline",
  "자동차세 납부 기한 및 연납 할인", "tax", "deadline", [
  { id: "claim-vehicle-tax-1h", fieldPath: "tax.first_half_june", text: "자동차세 1기분(상반기)은 매년 6월에 납부하며 정확한 기한은 확인이 필요합니다." },
  { id: "claim-vehicle-tax-2h", fieldPath: "tax.second_half_december", text: "자동차세 2기분(하반기)은 매년 12월에 납부하며 정확한 기한은 확인이 필요합니다." },
  { id: "claim-vehicle-tax-annual", fieldPath: "tax.annual_prepay_discount", text: "자동차세 연납 신청 시 할인율은 확인이 필요합니다." },
]);

// ===========================================================================
// 28. 서울 택시 심야할증 기준
// ===========================================================================
const e28: Entity = { id: "kr-transit-taxi-001", type: "transit", canonical_name: "서울 택시 심야할증", country: "KR", region: "서울특별시", city: null, created_at: null, updated_at: null };
const b28 = bundle(e28, "doc-kr-transit-taxi-night-ko", "taxi-night-surcharge",
  "서울 택시 심야 할증 기준", "transit", "fare-policy", [
  { id: "claim-taxi-night-time", fieldPath: "surcharge.start_time", text: "서울 택시 심야 할증 시작 시간은 확인이 필요합니다." },
  { id: "claim-taxi-base-fare", fieldPath: "fare.base_fare", text: "서울 택시 기본요금은 확인이 필요합니다." },
]);

// ===========================================================================
// 29. 국가건강검진 대상자 기준
// ===========================================================================
const e29: Entity = { id: "kr-medical-checkup-001", type: "medical", canonical_name: "국가건강검진", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b29 = bundle(e29, "doc-kr-medical-checkup-ko", "health-checkup-eligibility",
  "국가건강검진 대상자 및 주기", "medical", "eligibility", [
  { id: "claim-checkup-cycle", fieldPath: "eligibility.cycle", text: "국가건강검진 대상자와 주기는 확인이 필요합니다." },
  { id: "claim-checkup-cost", fieldPath: "eligibility.cost", text: "국가건강검진 본인 부담 비용은 확인이 필요합니다." },
]);

// ===========================================================================
// 30. 주민등록증 재발급
// ===========================================================================
const e30: Entity = { id: "kr-gov-id-reissue-001", type: "government", canonical_name: "주민등록증 재발급", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b30 = bundle(e30, "doc-kr-gov-id-reissue-ko", "resident-id-reissue",
  "주민등록증 재발급 소요일 및 비용", "government", "process", [
  { id: "claim-id-reissue-days", fieldPath: "reissue.processing_days", text: "주민등록증 재발급 소요일은 확인이 필요합니다." },
  { id: "claim-id-reissue-fee", fieldPath: "reissue.fee", text: "주민등록증 재발급 수수료는 확인이 필요합니다." },
]);

// ===========================================================================
// 31. 무인민원발급기 운영 시간
// ===========================================================================
const e31: Entity = { id: "kr-gov-kiosk-001", type: "government", canonical_name: "무인민원발급기", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b31 = bundle(e31, "doc-kr-gov-kiosk-ko", "unmanned-kiosk-hours",
  "무인민원발급기 이용 시간 및 발급 서류", "government", "schedule", [
  { id: "claim-kiosk-hours", fieldPath: "kiosk.operating_hours", text: "무인민원발급기 운영 시간은 설치 장소별로 다릅니다. 주민센터 내 기기는 운영시간 외 사용 불가한 경우가 많습니다." },
  { id: "claim-kiosk-docs", fieldPath: "kiosk.available_docs", text: "무인민원발급기에서 발급 가능한 주요 서류(주민등록등본·초본 등)는 확인이 필요합니다." },
]);

// ===========================================================================
// 32. 휴대폰 소액결제 한도
// ===========================================================================
const e32: Entity = { id: "kr-finance-micropay-001", type: "finance", canonical_name: "휴대폰 소액결제", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b32 = bundle(e32, "doc-kr-finance-micropay-ko", "mobile-micropayment-limit",
  "휴대폰 소액결제 월 한도", "finance", "policy", [
  { id: "claim-micropay-limit", fieldPath: "limit.monthly_max", text: "휴대폰 소액결제 월 한도는 통신사별로 다르며 확인이 필요합니다." },
  { id: "claim-micropay-minor", fieldPath: "limit.minor_restriction", text: "미성년자의 소액결제 한도와 제한 방법은 확인이 필요합니다." },
]);

// ===========================================================================
// 33. 최저시급 ✅ VERIFIED
// ===========================================================================
const e33: Entity = { id: "kr-labor-minwage-001", type: "labor", canonical_name: "최저임금", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId33 = "doc-kr-labor-minwage-ko";
const b33 = vBundle(e33, docId33, "minimum-wage-hourly",
  "최저시급 (2026년)", "labor", "wage", [
  vClaim("claim-minwage-2026", docId33, e33.id, "wage.hourly_rate",
    "2026년 최저시급은 10,320원입니다.",
    "10,320원/시간 (2026년)", "high",
    "https://www.minimumwage.go.kr/customer/notice/view.do?bultnId=4657",
    "최저임금위원회 - 2026년 적용 최저임금 고시 (고용노동부 고시 제2025-47호)",
    "적용 기간 2026년 1월 1일~12월 31일. 전 사업장 동일 금액.",
    "2026-12-26"),
  vClaim("claim-minwage-monthly", docId33, e33.id, "wage.monthly_estimate",
    "2026년 최저임금의 월 환산액은 2,156,880원입니다 (주 40시간, 월 209시간 기준).",
    "2,156,880원/월 (2026년, 209시간 환산)", "high",
    "https://www.minimumwage.go.kr/customer/notice/view.do?bultnId=4657",
    "최저임금위원회 - 2026년 적용 최저임금 고시 (고용노동부 고시 제2025-47호)",
    "주 소정근로 40시간, 유급 주휴 포함 월 209시간 기준.",
    "2026-12-26"),
], "2026년 시간당 10,320원 / 월 2,156,880원");

// ===========================================================================
// 34. KTX 환불 위약금 ✅ VERIFIED (NEW)
// ===========================================================================
const e34: Entity = { id: "kr-transit-ktx-001", type: "transit", canonical_name: "KTX 코레일", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId34 = "doc-kr-transit-ktx-refund-ko";
const b34 = vBundle(e34, docId34, "ktx-refund-penalty",
  "KTX 환불 위약금 기준 (코레일)", "transit", "cancellation-policy", [
  vClaim("claim-ktx-before-3h", docId34, e34.id, "refund.before_3hours",
    "월~목요일 KTX는 출발 3시간 전까지 취소하면 위약금이 없고, 그 후 출발 전까지는 5%입니다.",
    "월~목: 출발 3시간 전까지 무료, 이후 출발 전까지 5%", "high",
    "https://info.korail.com/DATA/preview/202611/_DATA_bbs_197_20260327051742611_eHie.hwp.xhtml",
    "한국철도공사 - 여객운송약관 (위약금)",
    "출발 전 월~목요일: 3시간 전까지 무료, 3시간 전 경과 후부터 출발시각 전까지 5%.",
    "2026-12-26"),
  vClaim("claim-ktx-after-depart", docId34, e34.id, "refund.after_departure",
    "KTX 출발 후 위약금은 20분까지 월~목요일 15%, 금~일요일·공휴일 30%이고, 60분까지 40%, 도착 전까지 70%입니다.",
    "출발 후 20분: 월~목 15%, 금~일·공휴일 30% / 60분: 40% / 도착 전: 70%", "high",
    "https://info.korail.com/DATA/preview/202611/_DATA_bbs_197_20260327051742611_eHie.hwp.xhtml",
    "한국철도공사 - 여객운송약관 (위약금)",
    "출발 후: 20분까지 30%(단, 월~목요일은 15%), 60분까지 40%, 도착시각 전까지 70%.",
    "2026-12-26"),
], "월~목 출발 3시간 전까지 무료; 출발 후 20분 15%(금~일·공휴일 30%), 60분 40%, 도착 전 70%");

// ===========================================================================
// 35. 서울 지하철 기본요금 ✅ VERIFIED (NEW)
// ===========================================================================
const e35: Entity = { id: "kr-transit-metro-fare-001", type: "transit", canonical_name: "수도권 지하철 기본요금", country: "KR", region: "서울특별시", city: null, created_at: null, updated_at: null };
const docId35 = "doc-kr-transit-metro-fare-ko";
const b35 = vBundle(e35, docId35, "seoul-metro-base-fare",
  "수도권 지하철 기본요금 (2025년 6월 기준)", "transit", "fare-schedule", [
  vClaim("claim-metro-adult-card", docId35, e35.id, "fare.adult_card",
    "수도권 지하철 성인 교통카드 기본요금은 1,550원입니다 (10km 이하, 2025년 6월 28일 적용).",
    "1,550원 (교통카드 / 10km 이하)", "high",
    "https://news.seoul.go.kr/traffic/traffic_price",
    "서울특별시 - 교통 요금 안내",
    "2025년 6월 28일부터 적용. 현금 승차는 100원 추가."),
  vClaim("claim-metro-youth-card", docId35, e35.id, "fare.youth_card",
    "수도권 지하철 청소년(13~18세) 교통카드 기본요금은 900원입니다 (2025년 6월 28일 적용).",
    "900원 (청소년 교통카드)", "high",
    "https://www.seoulmetro.co.kr/en/page.do?menuIdx=354",
    "서울교통공사 - 운임안내",
    "청소년(만 13~18세) 기준. 2025.6.28 인상 반영."),
  vClaim("claim-metro-child-card", docId35, e35.id, "fare.child_card",
    "수도권 지하철 어린이(6~12세) 교통카드 기본요금은 550원입니다 (2025년 6월 28일 적용).",
    "550원 (어린이 교통카드)", "high",
    "https://www.seoulmetro.co.kr/en/page.do?menuIdx=354",
    "서울교통공사 - 운임안내",
    "어린이(만 6~12세) 기준. 2025.6.28 인상 반영. 만 6세 미만 무료."),
], "성인 1,550원 / 청소년 900원 / 어린이 550원 (교통카드, 2025.6.28~)");

// ===========================================================================
// 36. 실업급여 수급 조건 및 하한액 ✅ VERIFIED (NEW)
// ===========================================================================
const e36: Entity = { id: "kr-labor-unemployment-001", type: "labor", canonical_name: "실업급여", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId36 = "doc-kr-labor-unemployment-ko";
const b36 = vBundle(e36, docId36, "unemployment-benefit-conditions",
  "실업급여 수급 조건 및 금액 (2026년)", "labor", "policy", [
  vClaim("claim-unemp-eligibility", docId36, e36.id, "benefit.eligibility",
    "실업급여(구직급여)는 이직일 전 18개월 동안 고용보험 피보험 단위기간이 180일 이상이고, 비자발적으로 이직하고, 근로 의사와 능력이 있으나 미취업 상태에서 재취업 활동을 하는 사람이 받습니다.",
    "18개월 내 고용보험 180일 이상 + 비자발적 퇴직 + 재취업 활동", "high",
    "https://www.moel.go.kr/common/downloadFile.do?bbs_id=23&bbs_seq=20260200945&file_ext=pdf&file_seq=20260201644",
    "고용노동부 - 실업급여 안내 자료 (2026)",
    "구직급여 수급요건 안내.",
    "2026-12-26"),
  vClaim("claim-unemp-daily-floor", docId36, e36.id, "benefit.daily_minimum",
    "2026년 실업급여(구직급여) 1일 하한액은 66,048원입니다 (2026년 최저시급 10,320원의 80% × 8시간).",
    "1일 하한액: 66,048원 (2026년, 8시간 기준)", "high",
    "https://www.moel.go.kr/common/downloadFile.do?bbs_id=23&bbs_seq=20260200945&file_ext=pdf&file_seq=20260201644",
    "고용노동부 - 실업급여 안내 자료 (2026)",
    "10,320원 × 80% × 8시간 = 66,048원. 2027년 금액은 2026-12-26 현재 미확인.",
    "2026-12-26"),
  vClaim("claim-unemp-daily-cap", docId36, e36.id, "benefit.daily_maximum",
    "2026년 실업급여(구직급여) 1일 상한액은 68,100원입니다.",
    "1일 상한액: 68,100원 (2026년)", "high",
    "https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=18736",
    "고용노동부 - 고용보험법 시행령 개정 보도자료 (2025-12-16)",
    "임금일액 상한 11만3,500원으로 조정, 상한액 66,000원에서 68,100원으로 인상. 2027년 금액은 2026-12-26 현재 미확인.",
    "2026-12-26"),
], "18개월 내 180일 + 비자발적 퇴직; 1일 하한 66,048원 / 상한 68,100원 (2026)");

// ===========================================================================
// 37. 건강보험 피부양자 소득 기준 ✅ VERIFIED (NEW)
// ===========================================================================
const e37: Entity = { id: "kr-nhis-dependent-001", type: "insurance", canonical_name: "건강보험 피부양자", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId37 = "doc-kr-nhis-dependent-ko";
const b37 = vBundle(e37, docId37, "health-insurance-dependent-eligibility",
  "건강보험 피부양자 소득 기준 (2026년)", "insurance", "eligibility", [
  vClaim("claim-dependent-income-cap", docId37, e37.id, "eligibility.annual_income_cap",
    "건강보험 피부양자가 되려면 전체 소득을 합해 연 2,000만원 이하여야 합니다.",
    "연간 합산소득 2,000만원 이하", "high",
    "https://www.nhis.or.kr/nhis/policy/wbhada07400m01.do",
    "국민건강보험공단 - 피부양자 소득 및 재산요건",
    "사업·이자·배당·연금·근로기타소득 등을 합하여 연간 2천만원 이하. 기혼자는 부부가 각각 충족.",
    "2026-12-26"),
  vClaim("claim-dependent-biz-rule", docId37, e37.id, "eligibility.business_income_rule",
    "사업자등록이 있으면 사업소득이 없어야 하고, 사업자등록이 없으면 사업소득이 연 500만원 이하여야 건강보험 피부양자로 인정됩니다. 국가유공자 등 예외 대상은 등록 여부와 관계없이 연 500만원 이하입니다.",
    "사업자등록 있음: 사업소득 없어야 함 / 등록 없음: 연 500만원 이하", "high",
    "https://www.nhis.or.kr/nhis/policy/wbhada07400m01.do",
    "국민건강보험공단 - 피부양자 소득 및 재산요건",
    "주택임대소득은 사업자등록 여부와 관계없이 소득이 있으면 제외.",
    "2026-12-26"),
  vClaim("claim-dependent-property-cap", docId37, e37.id, "eligibility.property_cap",
    "재산세 과세표준이 5억 4,000만원 초과 9억원 이하이면 연 소득이 1,000만원 이하여야 피부양자로 인정됩니다.",
    "재산과표 5.4억 초과~9억 이하: 연 소득 1,000만원 이하", "high",
    "https://www.nhis.or.kr/nhis/policy/wbhada07400m01.do",
    "국민건강보험공단 - 피부양자 소득 및 재산요건",
    "재산과표 5.4억원 이하는 추가 소득 조건 없음.",
    "2026-12-26"),
], "연 소득 합계 2,000만원 이하; 사업자등록이 있으면 사업소득이 없어야 함");

// ===========================================================================
// 38. 운전면허 갱신 비용 및 주기 ✅ VERIFIED (NEW)
// ===========================================================================
const e38: Entity = { id: "kr-gov-license-renew-001", type: "government", canonical_name: "운전면허 갱신", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId38 = "doc-kr-gov-license-renew-ko";
const b38 = vBundle(e38, docId38, "drivers-license-renewal",
  "운전면허 갱신(적성검사) 비용 및 주기", "government", "process", [
  vClaim("claim-license-period", docId38, e38.id, "renewal.timing",
    "운전면허 갱신(적성검사) 기간은 갱신하는 해의 생일 전후 각각 6개월 이내입니다. 2026년 1월 1일 전에 면허증을 받은 사람은 시행 후 첫 갱신에 한해 종전 기간(그 해 1월 1일~12월 31일)을 따라도 됩니다.",
    "생일 전후 각 6개월 이내 (2026년 전 발급자의 첫 갱신은 종전 1.1~12.31도 가능)", "high",
    "https://www.law.go.kr/LSW/lsRvsDocListP.do?chrClsCd=010102&lsId=001638",
    "국가법령정보센터 - 도로교통법 개정문 (법률 제21016호, 제87조·부칙 제2조)",
    "부칙 제2조: 시행 전 발급자의 첫 갱신은 개정 기간과 종전 기간 중 하나에 따른다.",
    "2026-12-26"),
  vClaim("claim-license-fee-1", docId38, e38.id, "renewal.fee_class1",
    "1종 운전면허 적성검사 수수료는 일반 면허증 16,000원, 모바일IC 면허증 21,000원입니다. 신체검사비는 별도입니다.",
    "1종: 일반 16,000원 / 모바일IC 21,000원 (신체검사비 별도)", "high",
    "https://www.safedriving.or.kr/diGuide/selectDiGuide01.do?menuCd=MN-PO-1211",
    "한국도로교통공단 - 정기적성검사/면허갱신 안내",
    "수수료 모바일IC 21,000원 / 일반 16,000원 (신체검사비 별도).",
    "2026-12-26"),
], "생일 전후 6개월 이내; 1종 16,000원 / 모바일IC 21,000원");

// ===========================================================================
// 39. 전기차 급속충전 요금 (환경부) ✅ VERIFIED (NEW)
// ===========================================================================
const e39: Entity = { id: "kr-ev-charging-001", type: "environment", canonical_name: "전기차 공공충전소", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId39 = "doc-kr-ev-charging-ko";
const b39 = vBundle(e39, docId39, "ev-charging-rate",
  "전기차 공공 급속충전 요금 (2026년 8월 기준)", "environment", "fee-schedule", [
  vClaim("claim-ev-50kw", docId39, e39.id, "fee.fast_50kw_kwh",
    "공공 전기차 충전기 50kW 이상 100kW 미만의 요금은 1kWh에 325.6원입니다 (2026년 8월 1일부터).",
    "50~100kW 미만: 325.6원/kWh", "high",
    "https://www.korea.kr/multi/visualNewsView.do?newsId=148967839",
    "정책브리핑 - 공공 전기차 충전요금 변경 (2026-08-01 시행)",
    "충전기 출력별 5단계 요금 중 50kW 이상 100kW 미만.",
    "2026-12-26"),
  vClaim("claim-ev-100kw", docId39, e39.id, "fee.fast_100kw_kwh",
    "공공 전기차 충전기 100kW 이상 200kW 미만의 요금은 1kWh에 348.4원입니다 (2026년 8월 1일부터).",
    "100~200kW 미만: 348.4원/kWh", "high",
    "https://www.korea.kr/multi/visualNewsView.do?newsId=148967839",
    "정책브리핑 - 공공 전기차 충전요금 변경 (2026-08-01 시행)",
    "충전기 출력별 5단계 요금 중 100kW 이상 200kW 미만.",
    "2026-12-26"),
], "50~100kW 325.6원/kWh, 100~200kW 348.4원/kWh");

// ===========================================================================
// 40. 부가가치세 신고 납부 기한 (NEW)
// ===========================================================================
const e40: Entity = { id: "kr-tax-vat-001", type: "tax", canonical_name: "부가가치세", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b40 = bundle(e40, "doc-kr-tax-vat-ko", "vat-filing-deadline",
  "부가가치세 신고·납부 기한", "tax", "deadline", [
  { id: "claim-vat-general-1h", fieldPath: "filing.general_first_half", text: "일반과세자 부가세 1기 신고·납부 기한은 확인이 필요합니다." },
  { id: "claim-vat-general-2h", fieldPath: "filing.general_second_half", text: "일반과세자 부가세 2기 신고·납부 기한은 확인이 필요합니다." },
  { id: "claim-vat-simplified", fieldPath: "filing.simplified_period", text: "간이과세자 부가세 신고 기한은 확인이 필요합니다." },
]);

// ===========================================================================
// 41. 4대보험 요율 (직장가입자) (NEW)
// ===========================================================================
const e41: Entity = { id: "kr-insurance-4types-001", type: "insurance", canonical_name: "4대보험", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const docId41 = "doc-kr-insurance-4types-ko";
const b41 = vBundle(e41, docId41, "four-major-insurance-rates",
  "4대보험 요율 (직장가입자 2026년)", "insurance", "fee-schedule", [
  vClaim("claim-health-ins-rate", docId41, e41.id, "rate.health_insurance",
    "2026년 건강보험료율은 보수월액의 7.19%이며, 직장가입자는 노사 각 3.595%씩 부담합니다.",
    "건강보험: 7.19% (노사 각 3.595%)", "high",
    "https://www.nhis.or.kr/nhis/etc/20251204_banner_pop01.do",
    "국민건강보험공단 - 2026년 건강·장기요양보험료율 안내",
    "2026년 1월 1일부터 7.19% (2025년 7.09%).",
    "2026-12-26"),
  claimStub("claim-employment-ins-rate", docId41, e41.id, "rate.employment_insurance",
    "고용보험료율은 확인이 필요합니다."),
  claimStub("claim-industrial-ins-rate", docId41, e41.id, "rate.industrial_accident",
    "산재보험료율은 업종별로 다르며 확인이 필요합니다."),
], "건강보험 7.19% (노사 각 3.595%); 국민연금 9.5% (노사 각 4.75%)");

// ===========================================================================
// 42. 도시가스 요금 기준 (NEW)
// ===========================================================================
const e42: Entity = { id: "kr-utility-gas-001", type: "utility", canonical_name: "도시가스", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b42 = bundle(e42, "doc-kr-utility-gas-ko", "city-gas-rate",
  "도시가스 요금 기준단가 (가정용)", "utility", "fee-schedule", [
  { id: "claim-gas-mj-rate", fieldPath: "rate.per_mj", text: "가정용 도시가스 MJ당 단가는 확인이 필요합니다. 지역·공급사별로 다름." },
  { id: "claim-gas-basic-fee", fieldPath: "rate.basic_fee", text: "도시가스 기본요금(월정액)은 확인이 필요합니다." },
]);

// ===========================================================================
// 43. 전기요금 기준 (한전) (NEW)
// ===========================================================================
const e43: Entity = { id: "kr-utility-electricity-001", type: "utility", canonical_name: "전기요금(한전)", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b43 = bundle(e43, "doc-kr-utility-electricity-ko", "electricity-rate-hanon",
  "전기요금 기준 단가 (한전 주택용)", "utility", "fee-schedule", [
  { id: "claim-electricity-tier1", fieldPath: "rate.tier1_kwh", text: "주택용 전기요금 1단계(200kWh 이하) 단가는 확인이 필요합니다." },
  { id: "claim-electricity-basic", fieldPath: "rate.basic_fee_under200", text: "주택용 전기 기본요금은 사용량 구간에 따라 다르며 확인이 필요합니다." },
]);

// ===========================================================================
// 44. 건강보험 피부양자 등록 방법 (NEW)
// ===========================================================================
const e44: Entity = { id: "kr-nhis-reg-method-001", type: "insurance", canonical_name: "건강보험 피부양자 등록", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b44 = bundle(e44, "doc-kr-nhis-dependent-reg-ko", "nhis-dependent-registration",
  "건강보험 피부양자 등록 방법", "insurance", "process", [
  { id: "claim-dep-reg-who", fieldPath: "registration.eligible_relations", text: "건강보험 피부양자로 등록 가능한 가족 관계(배우자·직계존비속 등)는 확인이 필요합니다." },
  { id: "claim-dep-reg-how", fieldPath: "registration.method", text: "건강보험 피부양자 등록 방법(직장 통보·건강보험공단 직접 신청 등)은 확인이 필요합니다." },
]);

// ===========================================================================
// 45. 인감증명서 발급 비용 (NEW)
// ===========================================================================
const e45: Entity = { id: "kr-gov-seal-cert-001", type: "government", canonical_name: "인감증명서", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b45 = bundle(e45, "doc-kr-gov-seal-cert-ko", "seal-certificate-fee",
  "인감증명서 발급 비용 및 방법", "government", "process", [
  { id: "claim-seal-cert-fee", fieldPath: "issuance.fee", text: "인감증명서 발급 수수료는 확인이 필요합니다." },
  { id: "claim-seal-cert-online", fieldPath: "issuance.online_available", text: "인감증명서 온라인 발급 가능 여부는 확인이 필요합니다." },
]);

// ===========================================================================
// 46. 네이버 스마트스토어 판매 수수료 (NEW)
// ===========================================================================
const e46: Entity = { id: "kr-ecommerce-smartstore-001", type: "ecommerce", canonical_name: "네이버 스마트스토어", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b46 = bundle(e46, "doc-kr-ecommerce-smartstore-ko", "naver-smartstore-fee",
  "네이버 스마트스토어 판매 수수료", "ecommerce", "fee-schedule", [
  { id: "claim-smartstore-commission", fieldPath: "fee.sales_commission_rate", text: "네이버 스마트스토어 판매 수수료율은 확인이 필요합니다. (결제 방식·카테고리별 상이)" },
  { id: "claim-smartstore-settlement", fieldPath: "fee.settlement_cycle", text: "스마트스토어 정산 주기(영업일 기준)는 확인이 필요합니다." },
]);

// ===========================================================================
// 47. 병원 진찰료 본인부담률 (NEW)
// ===========================================================================
const e47: Entity = { id: "kr-medical-copay-001", type: "medical", canonical_name: "병원 본인부담률", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b47 = bundle(e47, "doc-kr-medical-copay-ko", "hospital-patient-copay-rate",
  "병원급별 본인부담률 (건강보험)", "medical", "policy", [
  { id: "claim-copay-clinic", fieldPath: "copay.clinic_rate", text: "의원급 외래 진료 본인부담률은 확인이 필요합니다." },
  { id: "claim-copay-general-hosp", fieldPath: "copay.general_hospital_rate", text: "종합병원 외래 본인부담률은 확인이 필요합니다." },
  { id: "claim-copay-tertiary", fieldPath: "copay.tertiary_hospital_rate", text: "상급종합병원 외래(경증 질환) 본인부담률은 확인이 필요합니다." },
]);

// ===========================================================================
// 48. 아동수당 지급 기준 (NEW)
// ===========================================================================
const e48: Entity = { id: "kr-welfare-child-allowance-001", type: "welfare", canonical_name: "아동수당", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b48 = bundle(e48, "doc-kr-welfare-child-allowance-ko", "child-allowance-criteria",
  "아동수당 지급 기준 및 금액", "welfare", "policy", [
  { id: "claim-child-allowance-age", fieldPath: "allowance.eligible_age", text: "아동수당 지급 대상 연령은 확인이 필요합니다." },
  { id: "claim-child-allowance-amount", fieldPath: "allowance.monthly_amount", text: "아동수당 월 지급액은 확인이 필요합니다." },
]);

// ===========================================================================
// 49. 류현진 (KBO/MLB 투수) — person_athlete
// ===========================================================================
const e49: Entity = { id: "kr-person-athlete-ryu-hyun-jin-001", type: "person_athlete", canonical_name: "류현진", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b49 = bundle(e49, "doc-kr-person-athlete-ryu-hyun-jin-ko", "ryu-hyun-jin-current-team",
  "류현진 현재 소속팀 및 포지션", "person_athlete", "athlete-profile", [
  { id: "claim-ryuhj-team", fieldPath: "career.current_team", text: "류현진의 현재 소속팀은 확인이 필요합니다. AI는 과거 팀 정보를 최신인 것처럼 답하는 경우가 많습니다." },
  { id: "claim-ryuhj-position", fieldPath: "career.position", text: "류현진의 포지션(선발투수/구원)은 확인이 필요합니다." },
  { id: "claim-ryuhj-league", fieldPath: "career.league", text: "류현진이 현재 뛰는 리그(KBO/MLB)는 확인이 필요합니다." },
]);

// ===========================================================================
// 50. 손흥민 (축구선수) — person_athlete
// ===========================================================================
const e50: Entity = { id: "kr-person-athlete-son-heung-min-001", type: "person_athlete", canonical_name: "손흥민", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b50 = bundle(e50, "doc-kr-person-athlete-son-heung-min-ko", "son-heung-min-current-team",
  "손흥민 현재 소속팀 및 등번호", "person_athlete", "athlete-profile", [
  { id: "claim-son-team", fieldPath: "career.current_team", text: "손흥민의 현재 소속팀은 확인이 필요합니다." },
  { id: "claim-son-number", fieldPath: "career.uniform_number", text: "손흥민의 등번호는 확인이 필요합니다." },
  { id: "claim-son-position", fieldPath: "career.position", text: "손흥민의 주 포지션은 확인이 필요합니다." },
]);

// ===========================================================================
// 51. BTS (방탄소년단) 멤버 — person_entertainer
// ===========================================================================
const e51: Entity = { id: "kr-person-entertainer-bts-001", type: "person_entertainer", canonical_name: "BTS (방탄소년단)", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b51 = bundle(e51, "doc-kr-person-entertainer-bts-members-ko", "bts-members-agency",
  "BTS 멤버 구성 및 소속사", "person_entertainer", "group-profile", [
  { id: "claim-bts-agency", fieldPath: "career.agency", text: "BTS 소속사는 확인이 필요합니다." },
  { id: "claim-bts-members", fieldPath: "group.member_count", text: "BTS 현재 활동 멤버 수는 확인이 필요합니다." },
  { id: "claim-bts-activity", fieldPath: "career.activity_status", text: "BTS의 현재 그룹 활동 상태(완전체/개인활동)는 확인이 필요합니다." },
]);

// ===========================================================================
// 52. 블랙핑크 — person_entertainer
// ===========================================================================
const e52: Entity = { id: "kr-person-entertainer-blackpink-001", type: "person_entertainer", canonical_name: "블랙핑크 (BLACKPINK)", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b52 = bundle(e52, "doc-kr-person-entertainer-blackpink-ko", "blackpink-agency-members",
  "블랙핑크 소속사 및 멤버 현황", "person_entertainer", "group-profile", [
  { id: "claim-bp-agency", fieldPath: "career.agency", text: "블랙핑크 현재 소속사는 확인이 필요합니다. AI가 구버전 정보를 답하는 경우가 있습니다." },
  { id: "claim-bp-members", fieldPath: "group.member_list", text: "블랙핑크 멤버 이름 목록은 확인이 필요합니다." },
  { id: "claim-bp-debut", fieldPath: "career.debut_date", text: "블랙핑크 데뷔일은 확인이 필요합니다." },
]);

// ===========================================================================
// 53. 배스킨라빈스 민트초코칩 — product_food
// ===========================================================================
const e53: Entity = { id: "kr-product-food-br-mint-choco-001", type: "product_food", canonical_name: "배스킨라빈스 민트초코칩", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b53 = bundle(e53, "doc-kr-product-food-br-mint-choco-ko", "baskin-robbins-mint-choco-chip-allergens",
  "배스킨라빈스 민트초코칩 알레르기 성분", "product_food", "allergen-info", [
  { id: "claim-br-mint-allergens", fieldPath: "nutrition.allergens", text: "배스킨라빈스 민트초코칩 아이스크림의 알레르기 유발 성분은 확인이 필요합니다." },
  { id: "claim-br-mint-calories", fieldPath: "nutrition.calories_kcal", text: "배스킨라빈스 민트초코칩 1스쿱(Regular) 칼로리는 확인이 필요합니다." },
  { id: "claim-br-mint-ingredients", fieldPath: "nutrition.main_ingredients", text: "배스킨라빈스 민트초코칩의 주요 원재료는 확인이 필요합니다." },
]);

// ===========================================================================
// 54. 루브르 박물관 운영시간 — place_attraction (글로벌)
// ===========================================================================
const e54: Entity = { id: "fr-place-attraction-louvre-001", type: "place_attraction", canonical_name: "Musée du Louvre", country: "FR", region: "Île-de-France", city: "Paris", created_at: null, updated_at: null };
const b54 = bundle(e54, "doc-fr-place-louvre-hours-en", "louvre-museum-opening-hours",
  "Louvre Museum opening hours and closure days", "place_attraction", "venue-hours", [
  { id: "claim-louvre-hours-weekday", fieldPath: "hours.weekday", text: "The Louvre Museum weekday opening hours need verification." },
  { id: "claim-louvre-closed-day", fieldPath: "hours.closed_day", text: "The Louvre Museum regular closure day needs verification." },
  { id: "claim-louvre-ticket-adult", fieldPath: "fee.adult_entry", text: "The Louvre Museum adult ticket fee in euros needs verification." },
], "en");

const e56: Entity = { id: "us-gov-passport-fee-001", type: "government", canonical_name: "United States passport fees", country: "US", region: null, city: null, created_at: null, updated_at: null };
const b56 = bundle(e56, "doc-us-passport-fee-en", "passport-fee",
  "United States passport fee claims", "government", "document-fees", [
  { id: "claim-us-passport-book-fee", fieldPath: "fee.passport_book", text: "The U.S. passport book fee needs verification." },
  { id: "claim-us-passport-card-fee", fieldPath: "fee.passport_card", text: "The U.S. passport card fee needs verification." },
], "en");


const e58: Entity = { id: "kr-gov-passport-fee-en-001", type: "government", canonical_name: "Republic of Korea passport fees", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b58 = bundle(e58, "doc-kr-passport-fee-en", "passport-fee",
  "Republic of Korea passport fee claims", "government", "document-fees", [
  { id: "claim-kr-passport-book-fee-en", fieldPath: "fee.passport_book", text: "The Republic of Korea passport book fee needs verification." },
], "en");

const e57: Entity = { id: "jp-gov-residence-certificate-001", type: "government", canonical_name: "Japan residence certificate issuance", country: "JP", region: null, city: null, created_at: null, updated_at: null };
const b57 = bundle(e57, "doc-jp-residence-certificate-fee-en", "residence-certificate-fee",
  "Japan residence certificate fee claims", "government", "document-fees", [
  { id: "claim-jp-residence-certificate-fee", fieldPath: "fee.residence_certificate", text: "The Japan residence certificate issuance fee needs verification." },
], "en");

// ===========================================================================
// 55. 도로교통법 어린이 카시트 의무 — law_statute
// ===========================================================================
const e55: Entity = { id: "kr-law-statute-child-seat-001", type: "law_statute", canonical_name: "도로교통법 카시트 규정", country: "KR", region: null, city: null, created_at: null, updated_at: null };
const b55 = bundle(e55, "doc-kr-law-statute-child-seat-ko", "kr-road-traffic-act-child-seat",
  "도로교통법 어린이 카시트 의무 규정", "law_statute", "law-summary", [
  { id: "claim-childseat-age", fieldPath: "law.eligible_age", text: "도로교통법상 카시트 착용 의무 대상 나이는 확인이 필요합니다." },
  { id: "claim-childseat-penalty", fieldPath: "law.penalty", text: "카시트 미착용 시 과태료 금액은 확인이 필요합니다." },
  { id: "claim-childseat-exception", fieldPath: "law.exception", text: "카시트 착용 의무 예외 사항(차종·상황)은 확인이 필요합니다." },
]);

// ===========================================================================
// Backward-compatible exports
// ===========================================================================
export const seedEntity = laluceEntity;
export const seedDocument = b01.document;
export const seedClaims = b01.claims;
export const seedListing = b01.listing;
export const seedRegistryBundle = b01;

// All bundles — 55 entities
export const allRegistryBundles: RegistryDocumentBundle[] = [
  b01, b02, b03, b04, b05, b06, b07, b08,
  b09, b10, b11, b12, b13, b14, b15, b16,
  b17, b18, b19, b20, b21, b22, b23, b24,
  b25, b26, b27, b28, b29, b30, b31, b32,
  b33, b34, b35, b36, b37, b38, b39, b40,
  b41, b42, b43, b44, b45, b46, b47, b48,
  b49, b50, b51, b52, b53, b54,
  b56,
  b58,
  b57, b55,
];
