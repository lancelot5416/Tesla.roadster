export type Language = 'ko' | 'en';

export interface Translations {
  nav: {
    overview: string;
    spacexPkg: string;
    benefits: string;
    specs: string;
    studio: string;
    reserveNow: string;
    backdrop: string;
    dim: string;
    balanced: string;
    vivid: string;
  };
  hero: {
    badge: string;
    title1: string;
    title2: string;
    subtitle: string;
    metricAccelLabel: string;
    metricSpeedLabel: string;
    metricRangeLabel: string;
    exploreBtn: string;
    reserveBtn: string;
  };
  spacex: {
    tag: string;
    heading1: string;
    heading2: string;
    description: string;
    panelTitle: string;
    panelSubtitle: string;
    armed: string;
    thrustLabel: string;
    vectorStandard: string;
    vectorOverdrive: string;
    vectorActive: string;
    presetOff: string;
    presetLaunch: string;
    presetWarp: string;
    telemetryAccel: string;
    telemetryDownforce: string;
    telemetryPSI: string;
    statusStandby: string;
    statusActive: (val: number) => string;
  };
  bento: {
    kicker: string;
    heading: string;
    subtitle: string;
    card1Badge: string;
    card1Sub: string;
    card1Title: string;
    card1Desc: string;
    card1Feature1: string;
    card1Feature2: string;
    card2Kicker: string;
    card2Title: string;
    card2Desc: string;
    card2Footer: string;
    card2Seats: string;
    card3Kicker: string;
    card3Title: string;
    card3Desc: string;
    card3Stat1Val: string;
    card3Stat1Sub: string;
    card3Stat2Val: string;
    card3Stat2Sub: string;
    card4Kicker: string;
    card4Title: string;
    card4Desc: string;
    card4Footer: string;
  };
  specs: {
    kicker: string;
    title: string;
    tabPerformance: string;
    tabPowertrain: string;
    tabAerodynamics: string;
    perfAccel: string;
    perfAccelSub: string;
    perfSpeed: string;
    perfSpeedSub: string;
    perfQuarter: string;
    perfQuarterSub: string;
    perfZeroToHundred: string;
    perfZeroToHundredSub: string;
    powerBattery: string;
    powerBatterySub: string;
    powerDrive: string;
    powerDriveSub: string;
    powerTorque: string;
    powerTorqueSub: string;
    powerCharge: string;
    powerChargeSub: string;
    aeroRoof: string;
    aeroRoofVal: string;
    aeroRoofSub: string;
    aeroSeats: string;
    aeroSeatsVal: string;
    aeroSeatsSub: string;
    aeroWing: string;
    aeroWingVal: string;
    aeroWingSub: string;
    aeroCd: string;
    aeroCdVal: string;
    aeroCdSub: string;
  };
  studio: {
    kicker: string;
    title: string;
    description: string;
    paintSelection: string;
    selectedExterior: string;
    aeroTrim: string;
    glassRoof: string;
    roofRemoved: string;
    roofInstalled: string;
    wheels: string;
    wheelTurbine: string;
    wheelArachnid: string;
    previewLabel: (colorName: string) => string;
  };
  footer: {
    title: string;
    description: string;
    reserveBtn: string;
    backToTop: string;
    copyright: string;
    privacy: string;
    careers: string;
    contact: string;
  };
  modal: {
    portalBadge: string;
    title: string;
    subtitle: string;
    baseTitle: string;
    baseDeposit: string;
    baseSub: string;
    foundersTitle: string;
    foundersDeposit: string;
    foundersSub: string;
    spacexOptionTitle: string;
    spacexOptionSub: string;
    firstNameLabel: string;
    lastNameLabel: string;
    emailLabel: string;
    countryLabel: string;
    submitBtn: string;
    successBadge: string;
    successTitle: string;
    successDesc: (name: string) => string;
    resId: string;
    modelEdition: string;
    spacexPkgStatus: string;
    colorFinish: string;
    confirmationSent: string;
    doneBtn: string;
  };
}

export const translations: Record<Language, Translations> = {
  ko: {
    nav: {
      overview: '개요',
      spacexPkg: '스페이스X 패키지',
      benefits: '특장점',
      specs: '제원',
      studio: '스튜디오',
      reserveNow: '사전 예약',
      backdrop: '배경 모드:',
      dim: '어둡게',
      balanced: '표준',
      vivid: '선명하게',
    },
    hero: {
      badge: '차세대 하이퍼카 아키텍처',
      title1: '지구를 넘어.',
      title2: '한계를 넘어.',
      subtitle: '전 세계에서 가장 빠른 양산차. 신기록을 경신하는 압도적인 가속력, 주행 거리, 퍼포먼스. 스페이스X 콜드 가스 추진기 탑재.',
      metricAccelLabel: '0-60 mph (0-100km/h)',
      metricSpeedLabel: '최고 속도',
      metricRangeLabel: '1회 충전 주행거리',
      exploreBtn: '추진기 살펴보기',
      reserveBtn: '지금 예약하기',
    },
    spacex: {
      tag: 'SpaceX 로켓 추진기 패키지',
      heading1: '로켓 추진력 기반',
      heading2: '초가속 드라이브 모드',
      description: '옵션으로 제공되는 스페이스X 패키지는 차체 외곽에 10개의 콜드 가스 에어 추진기를 유기적으로 배치합니다. 이 로켓 추진 기술은 코너링, 트랙션, 최고 속도 및 급제동 성능을 물리적 한계 이상으로 끌어올립니다.',
      panelTitle: '콜드 가스 추진기 부스트',
      panelSubtitle: '스페이스X 초고압 공기 복합 용기(COPV) 연동 시스템',
      armed: '작동 대기',
      thrustLabel: '추진 벡터 출력',
      vectorStandard: '0% (표준 EV 모드)',
      vectorOverdrive: '100% (최대 오버드라이브)',
      vectorActive: '벡터 활성화 중',
      presetOff: '정지 (0%)',
      presetLaunch: '50% 런치 컨트롤',
      presetWarp: '100% 워프 모드',
      telemetryAccel: '0-60 mph 도달시간',
      telemetryDownforce: '다운포스 증가',
      telemetryPSI: '용기 압력 (PSI)',
      statusStandby: '시스템 대기 중 // 가동 준비 완료',
      statusActive: (val) => `스페이스X 로켓 추진기 ${val}% 출력 전개 중`,
    },
    bento: {
      kicker: '엔지니어링의 정점',
      heading: '모든 기록을 깨뜨리기 위한 설계',
      subtitle: '압도적인 에어로다이내믹 효율성과 우주적 성능, 호화로운 드라이빙 경험의 완벽한 융합.',
      card1Badge: 'SpaceX 패키지',
      card1Sub: '1.5G 횡가속도',
      card1Title: '1.9초 만에 0-60 mph 주파',
      card1Desc: '선택 사양인 콜드 가스 추진기 시스템을 통해 인간의 인지 한계를 시험하는 1.5G 이상의 지속적인 추진 가속력을 즉각적으로 뿜어냅니다.',
      card1Feature1: '10개의 콜드 가스 추진기',
      card1Feature2: '8.8초 미만의 쿼터마일',
      card2Kicker: '에어로 컨버터블',
      card2Title: '글래스 루프 스마트 수납',
      card2Desc: '초경량 탈착식 유리 루프가 트렁크에 깔끔하게 보관되어 개방감 넘치는 오픈 에어 하이퍼카의 매력을 그대로 즐길 수 있습니다.',
      card2Footer: '트렁크 완벽 수납 · 카본 복합재 프레임',
      card2Seats: '2+2 시트 구성',
      card3Kicker: '파워트레인',
      card3Title: '상시 사륜구동 & 10,000 Nm 토크',
      card3Desc: '3개의 전기 모터 아키텍처가 4개 바퀴 모두에 즉각적인 토크 벡터링을 제공하여 어떤 노면에서도 한 치의 오차 없는 접지력을 보장합니다.',
      card3Stat1Val: '3개 모터',
      card3Stat1Sub: '전륜 1개, 후륜 2개',
      card3Stat2Val: '10,000 Nm',
      card3Stat2Sub: '휠 최대 토크',
      card4Kicker: '주행거리 혁신',
      card4Title: '620 마일 (약 1,000 km) 주행거리',
      card4Desc: '200 kWh 대용량 구조화 배터리 팩을 탑재하여 서울에서 부산 왕복은 물론 고속도로 정속 주행 시에도 충전 걱정 없는 장거리 항속 능력을 발휘합니다.',
      card4Footer: '200 kWh 구조화 배터리 아키텍처 · V4 슈퍼차저 지원',
    },
    specs: {
      kicker: '기술 제원',
      title: '로드스터 상세 사양',
      tabPerformance: '퍼포먼스',
      tabPowertrain: '파워트레인',
      tabAerodynamics: '공기역학',
      perfAccel: '0-60 mph (가속력)',
      perfAccelSub: '스페이스X 패키지 적용 시 1.2초',
      perfSpeed: '최고 속도',
      perfSpeedSub: '시속 400 km/h 이상 항속',
      perfQuarter: '1/4 마일 (쿼터마일)',
      perfQuarterSub: '양산차 세계 신기록 달성',
      perfZeroToHundred: '0-100 mph 도달시간',
      perfZeroToHundredSub: '트라이모터 연속 토크 전개',
      powerBattery: '배터리 총 용량',
      powerBatterySub: '1회 충전 620마일(약 1,000km)',
      powerDrive: '구동 방식',
      powerDriveSub: '전자식 상시 사륜구동(AWD)',
      powerTorque: '휠 최대 토크',
      powerTorqueSub: '4륜 독립 벡터링 분배 제어',
      powerCharge: '초고속 슈퍼차징',
      powerChargeSub: '15분 충전으로 250마일 확보',
      aeroRoof: '루프 타입',
      aeroRoofVal: '탈착식 글래스',
      aeroRoofSub: '경량 글래스 하드탑 탈착식',
      aeroSeats: '승차 정원',
      aeroSeatsVal: '4인승 (2+2)',
      aeroSeatsSub: '2+2 하이퍼 스포츠 좌석',
      aeroWing: '가변 에어로 스포일러',
      aeroWingVal: '자동 가변식',
      aeroWingSub: '고속 다운포스 자동 전개',
      aeroCd: '공기저항계수 (Cd)',
      aeroCdVal: '0.24 Cd',
      aeroCdSub: '고속 유선형 에어로 바디 설계',
    },
    studio: {
      kicker: '인터랙티브 디자인 스튜디오',
      title: '나만의 로드스터 커스터마이징',
      description: '정밀 멀티코트 도장 마감과 휠, 루프 트림을 선택하여 공기역학적 실루엣을 실시간으로 확인해보세요.',
      paintSelection: '외장 컬러 선택',
      selectedExterior: '선택된 외장:',
      aeroTrim: '에어로 & 루프 트림',
      glassRoof: '글래스 루프',
      roofRemoved: '오픈에어 (탈착됨)',
      roofInstalled: '쿠페 모드 (장착됨)',
      wheels: '휠 디자인',
      wheelTurbine: '터빈 에어로 스포츠',
      wheelArachnid: '아라크니드 스포츠',
      previewLabel: (color) => `360° 실시간 프리뷰 · 도장: ${color}`,
    },
    footer: {
      title: '지금 사전 예약을 완료하세요',
      description: '테슬라 로드스터의 글로벌 생산 일정에 우선 배정됩니다. 한정 수량 파운더스 시리즈 및 스페이스X 추진기 패키지를 확인하세요.',
      reserveBtn: '지금 예약하기',
      backToTop: '맨 위로 이동',
      copyright: '© 2026 Tesla, Inc. All rights reserved. Designed for hyper-performance.',
      privacy: '개인정보 및 법적고지',
      careers: '채용정보',
      contact: '고객 문의',
    },
    modal: {
      portalBadge: '사전 예약 포털',
      title: '로드스터 예약 신청',
      subtitle: '글로벌 생산 라인 우선 배정 슬롯을 확정하세요.',
      baseTitle: '로드스터 (일반 모델)',
      baseDeposit: '보증금 $50,000 (약 6,700만원)',
      baseSub: '기본 생산 우선 배정 슬롯',
      foundersTitle: '파운더스 시리즈',
      foundersDeposit: '보증금 $250,000 (전액 납부)',
      foundersSub: '전 세계 1,000대 한정 생산',
      spacexOptionTitle: '스페이스X 콜드 가스 추진기 스위트 포함',
      spacexOptionSub: '1.2초 제로백을 위한 10개 초고압 로켓 추진기 장착',
      firstNameLabel: '이름 (First Name)',
      lastNameLabel: '성 (Last Name)',
      emailLabel: '이메일 주소',
      countryLabel: '국가 / 배송 지역',
      submitBtn: '예약 보증금 결제 진행',
      successBadge: '예약 접수 완료',
      successTitle: '미래에 오신 것을 환영합니다',
      successDesc: (name) => `감사합니다, ${name} 님. 테슬라 로드스터 생산 슬롯 배정이 성공적으로 완료되었습니다.`,
      resId: '예약 확인 번호:',
      modelEdition: '선택 모델:',
      spacexPkgStatus: '스페이스X 패키지:',
      colorFinish: '선택 외장 컬러:',
      confirmationSent: '확인 메일 발송처:',
      doneBtn: '확인 완료',
    },
  },
  en: {
    nav: {
      overview: 'OVERVIEW',
      spacexPkg: 'SPACEX PKG',
      benefits: 'BENEFITS',
      specs: 'SPECS',
      studio: 'STUDIO',
      reserveNow: 'Reserve Now',
      backdrop: 'Backdrop:',
      dim: 'Dim',
      balanced: 'Balanced',
      vivid: 'Vivid',
    },
    hero: {
      badge: 'Next-Gen Hypercar Architecture',
      title1: 'Beyond Earth.',
      title2: 'Beyond Speed.',
      subtitle: 'The quickest car in the world, with record-setting acceleration, range, and performance. Powered by SpaceX cold-gas thrusters.',
      metricAccelLabel: '0-60 mph',
      metricSpeedLabel: 'Top Speed',
      metricRangeLabel: 'Range',
      exploreBtn: 'Explore Thrusters',
      reserveBtn: 'Reserve Now',
    },
    spacex: {
      tag: 'SpaceX Thruster Package',
      heading1: 'Rocket-Propelled',
      heading2: 'Acceleration Mode',
      description: 'The optional SpaceX package equips the Roadster with 10 cold-gas air thrusters arranged seamlessly around the vehicle. These rocket thrusters dramatically improve cornering, traction, top speed, and braking.',
      panelTitle: 'Cold-Gas Thruster Boost',
      panelSubtitle: 'Engage SpaceX High-Pressure Air Composite Vessels',
      armed: 'ARMED',
      thrustLabel: 'Thrust Output Vector',
      vectorStandard: '0% (Standard EV)',
      vectorOverdrive: '100% (Max Overdrive)',
      vectorActive: 'Vector Active',
      presetOff: 'Off (0%)',
      presetLaunch: '50% Launch',
      presetWarp: '100% Warp',
      telemetryAccel: '0-60 Time',
      telemetryDownforce: 'Downforce',
      telemetryPSI: 'Vessel PSI',
      statusStandby: 'SYSTEM STANDBY // READY TO ENGAGE',
      statusActive: (val) => `SPACEX THRUSTERS AT ${val}% VECTOR`,
    },
    bento: {
      kicker: 'Engineering Marvels',
      heading: 'Designed to Shatter Records',
      subtitle: 'An aero-efficient electric hypercar that redefines performance, luxury, and astronomical range.',
      card1Badge: 'SpaceX Package',
      card1Sub: '1.5G Acceleration',
      card1Title: '0-60 mph in 1.9 Seconds',
      card1Desc: 'With the optional cold-gas thruster suite, acceleration pushes the boundaries of human physics, delivering over 1.5G of sustained force for sub-second reaction.',
      card1Feature1: '10 Cold-Gas Thrusters',
      card1Feature2: 'Sub-8.8s 1/4 Mile',
      card2Kicker: 'Aero Convertible',
      card2Title: 'Glass Roof Storage',
      card2Desc: 'A lightweight, removable glass roof stores neatly in the trunk for an open-air, convertible hypercar experience with panoramic cosmic views.',
      card2Footer: 'Seamless Trunk Integration · Carbon Composite Frame',
      card2Seats: '2+2 Seating',
      card3Kicker: 'Powertrain',
      card3Title: 'All-Wheel Drive & 10,000 Nm Torque',
      card3Desc: 'Tri-motor architecture provides instant torque vectoring to all four wheels for unparalleled grip, road hugging, and precision control.',
      card3Stat1Val: '3 Motors',
      card3Stat1Sub: '1 Front, 2 Rear',
      card3Stat2Val: '10,000 Nm',
      card3Stat2Sub: 'Wheel Torque',
      card4Kicker: 'Endurance',
      card4Title: '620 Miles Range',
      card4Desc: 'Supercharged 200 kWh structural battery pack allows high-speed cruising from Los Angeles to San Francisco and back without stopping to recharge.',
      card4Footer: '200 kWh Structural Battery Architecture · V4 Supercharging Capable',
    },
    specs: {
      kicker: 'Technical Telemetry',
      title: 'Roadster Specifications',
      tabPerformance: 'Performance',
      tabPowertrain: 'Powertrain',
      tabAerodynamics: 'Aerodynamics',
      perfAccel: 'Acceleration 0-60 mph',
      perfAccelSub: '1.2 s with SpaceX Thrusters',
      perfSpeed: 'Top Speed',
      perfSpeedSub: 'Over 400 km/h sustained',
      perfQuarter: '1/4 Mile Sprint',
      perfQuarterSub: 'World production car record',
      perfZeroToHundred: '0-100 mph',
      perfZeroToHundredSub: 'Seamless tri-motor thrust',
      powerBattery: 'Battery Capacity',
      powerBatterySub: '620 miles highway range',
      powerDrive: 'Drive System',
      powerDriveSub: 'All-Wheel Drive (AWD)',
      powerTorque: 'Wheel Torque',
      powerTorqueSub: 'Vectoring to all 4 corners',
      powerCharge: 'Supercharging',
      powerChargeSub: '15 min for 250 miles range',
      aeroRoof: 'Roof Style',
      aeroRoofVal: 'Removable Glass',
      aeroRoofSub: 'Lightweight glass convertible',
      aeroSeats: 'Seating Capacity',
      aeroSeatsVal: '4 Seats (2+2)',
      aeroSeatsSub: '2+2 performance seating',
      aeroWing: 'Active Aero',
      aeroWingVal: 'Adaptive Wing',
      aeroWingSub: 'Deployable rear wing spoiler',
      aeroCd: 'Drag Coefficient (Cd)',
      aeroCdVal: '0.24 Cd',
      aeroCdSub: 'Optimized high-velocity flow',
    },
    studio: {
      kicker: 'Interactive Studio',
      title: 'Design Your Roadster',
      description: 'Select an exclusive multi-coat paint finish to preview the aerodynamic silhouette in real-time.',
      paintSelection: 'Paint Selection',
      selectedExterior: 'Selected Exterior:',
      aeroTrim: 'Aero & Roof Trim',
      glassRoof: 'Glass Roof',
      roofRemoved: 'Removed (Open Air)',
      roofInstalled: 'Installed (Coupe)',
      wheels: 'Wheels',
      wheelTurbine: 'Turbine Aero Sport',
      wheelArachnid: 'Arachnid Aero Sport',
      previewLabel: (color) => `360° LIVE VEHICLE PREVIEW · FINISH: ${color}`,
    },
    footer: {
      title: 'Claim Your Reserve',
      description: 'Reserve your Tesla Roadster today. Limited Founders Series production slots available worldwide with prioritized SpaceX thruster delivery.',
      reserveBtn: 'Reserve Now',
      backToTop: 'Back to Top',
      copyright: '© 2026 Tesla, Inc. All rights reserved. Designed for hyper-performance.',
      privacy: 'Privacy & Legal',
      careers: 'Careers',
      contact: 'Contact',
    },
    modal: {
      portalBadge: 'Reservation Portal',
      title: 'Reserve Roadster',
      subtitle: 'Secure your prioritized delivery slot in the global production schedule.',
      baseTitle: 'Roadster (Base)',
      baseDeposit: '$50,000 Deposit',
      baseSub: 'Base reservation slot',
      foundersTitle: 'Founders Series',
      foundersDeposit: '$250,000 Deposit',
      foundersSub: 'Limited to 1,000 units worldwide',
      spacexOptionTitle: 'Include SpaceX Cold-Gas Thruster Suite',
      spacexOptionSub: '10 high-pressure rocket thrusters for sub-1.2s acceleration',
      firstNameLabel: 'First Name',
      lastNameLabel: 'Last Name',
      emailLabel: 'Email Address',
      countryLabel: 'Country / Delivery Region',
      submitBtn: 'Complete Reservation',
      successBadge: 'Reservation Confirmed',
      successTitle: 'Welcome to the Future',
      successDesc: (name) => `Thank you, ${name}. Your Tesla Roadster reservation has been locked in.`,
      resId: 'Reservation ID:',
      modelEdition: 'Model Edition:',
      spacexPkgStatus: 'SpaceX Package:',
      colorFinish: 'Color Finish:',
      confirmationSent: 'Confirmation Sent To:',
      doneBtn: 'Done',
    },
  },
};
