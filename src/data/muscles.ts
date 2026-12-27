export type Muscle =
  | 'chest_up' | 'chest_mid' | 'fdelt' | 'sdelt' | 'rdelt' | 'cuff' | 'serratus'
  | 'lats' | 'upback' | 'lowtrap' | 'uptrap' | 'erectors'
  | 'biceps' | 'brachialis' | 'brachiorad' | 'tri_long' | 'tri_lat' | 'fflex' | 'fext' | 'rot'
  | 'quads' | 'rf' | 'hams' | 'glute_max' | 'glute_med' | 'adductors' | 'hipflex'
  | 'gastroc' | 'soleus' | 'tib' | 'abs' | 'obliques' | 'neck';

/** `keys` are muscle keys in the anatomy model. */
export const MUSCLES: Record<Muscle, { name: string; keys: string[] }> = {
  chest_up: { name: 'Upper chest', keys: ['pectoralis_major_clavicular'] },
  chest_mid: { name: 'Mid and lower chest', keys: ['pectoralis_major_sternocostal', 'pectoralis_major_abdominal'] },
  fdelt: { name: 'Front delts', keys: ['deltoid_anterior'] },
  sdelt: { name: 'Side delts', keys: ['deltoid_lateral'] },
  rdelt: { name: 'Rear delts', keys: ['deltoid_posterior'] },
  cuff: { name: 'Rotator cuff', keys: ['supraspinatus', 'infraspinatus', 'subscapularis', 'teres_minor'] },
  serratus: { name: 'Serratus', keys: ['serratus_anterior'] },
  lats: { name: 'Lats', keys: ['latissimus_dorsi', 'teres_major'] },
  upback: { name: 'Upper back', keys: ['trapezius_middle', 'rhomboid_major', 'rhomboid_minor'] },
  // The model has these two names the wrong way round: its trapezius_lower runs from the neck to the collarbone.
  lowtrap: { name: 'Lower traps', keys: ['trapezius_upper'] },
  uptrap: { name: 'Upper traps', keys: ['trapezius_lower', 'levator_scapulae'] },
  erectors: { name: 'Spinal erectors', keys: ['iliocostalis_lumborum', 'iliocostalis_thoracis', 'longissimus_thoracis', 'spinalis_thoracis', 'multifidus_lumborum', 'quadratus_lumborum'] },
  biceps: { name: 'Biceps', keys: ['biceps_brachii_long', 'biceps_brachii_short'] },
  brachialis: { name: 'Brachialis', keys: ['brachialis'] },
  brachiorad: { name: 'Brachioradialis', keys: ['brachioradialis_muscle'] },
  tri_long: { name: 'Triceps long head', keys: ['triceps_long'] },
  tri_lat: { name: 'Triceps', keys: ['triceps_lateral', 'triceps_medial'] },
  fflex: { name: 'Wrist and finger flexors', keys: ['flexor_carpi_radialis', 'palmaris_longus_muscle', 'humeral_head_of_flexor_carpi_ulnaris', 'ulnar_head_of_flexor_carpi_ulnaris', 'humero_ulnar_head_of_flexor_digitorum_superficialis', 'radial_head_of_flexor_digitorum_superficialis', 'flexor_digitorum_profundus', 'flexor_pollicis_longus'] },
  fext: { name: 'Wrist and finger extensors', keys: ['extensor_digitorum', 'ulnar_head_of_extensor_carpi_ulnaris', 'humeral_head_of_extensor_carpi_ulnaris', 'extensor_carpi_radialis_longus', 'extensor_carpi_radialis_brevis', 'extensor_digiti_minimi', 'extensor_indicis'] },
  rot: { name: 'Supinators and pronators', keys: ['supinator', 'superficial_head_of_pronator_teres', 'deep_head_of_pronator_teres', 'pronator_quadratus'] },
  quads: { name: 'Quads', keys: ['vastus_lateralis', 'vastus_medialis', 'vastus_intermedius'] },
  rf: { name: 'Rectus femoris', keys: ['rectus_femoris'] },
  hams: { name: 'Hamstrings', keys: ['biceps_femoris_long', 'biceps_femoris_short', 'semitendinosus', 'semimembranosus'] },
  glute_max: { name: 'Glute max', keys: ['gluteus_maximus'] },
  glute_med: { name: 'Glute med and min', keys: ['gluteus_medius', 'gluteus_minimus', 'tensor_fasciae_latae'] },
  adductors: { name: 'Adductors', keys: ['adductor_magnus', 'adductor_longus', 'adductor_brevis', 'gracilis', 'pectineus'] },
  hipflex: { name: 'Hip flexors', keys: ['iliacus', 'psoas_major', 'sartorius'] },
  gastroc: { name: 'Gastrocnemius', keys: ['gastrocnemius_lateral', 'gastrocnemius_medial'] },
  soleus: { name: 'Soleus', keys: ['soleus'] },
  tib: { name: 'Tibialis', keys: ['tibialis_anterior'] },
  abs: { name: 'Abs', keys: ['rectus_abdominis'] },
  obliques: { name: 'Obliques', keys: ['external_oblique', 'internal_oblique', 'transversus_abdominis'] },
  neck: { name: 'Neck', keys: ['sternocleidomastoid', 'scalenus_medius', 'scalenus_anterior', 'scalenus_posterior', 'splenius_capitis', 'splenius_colli'] },
};

export type GroupId = 'chest' | 'fdelt' | 'sdelt' | 'rdelt' | 'lats' | 'upback' | 'traps' | 'biceps' | 'brach' | 'triceps' | 'forearms'
  | 'quads' | 'hams' | 'glutes' | 'adductors' | 'calves' | 'abs' | 'erectors' | 'neck' | 'small';

export const GROUPS: { id: GroupId; name: string; muscles: Muscle[] }[] = [
  { id: 'chest', name: 'Chest', muscles: ['chest_up', 'chest_mid'] },
  { id: 'fdelt', name: 'Front delts', muscles: ['fdelt'] },
  { id: 'sdelt', name: 'Side delts', muscles: ['sdelt'] },
  { id: 'rdelt', name: 'Rear delts', muscles: ['rdelt'] },
  { id: 'lats', name: 'Lats', muscles: ['lats'] },
  { id: 'upback', name: 'Upper back', muscles: ['upback', 'lowtrap'] },
  { id: 'traps', name: 'Upper traps', muscles: ['uptrap'] },
  { id: 'biceps', name: 'Biceps', muscles: ['biceps'] },
  { id: 'brach', name: 'Brachialis and brachioradialis', muscles: ['brachialis', 'brachiorad'] },
  { id: 'triceps', name: 'Triceps', muscles: ['tri_long', 'tri_lat'] },
  { id: 'forearms', name: 'Forearms', muscles: ['fflex', 'fext', 'rot'] },
  { id: 'quads', name: 'Quads', muscles: ['quads', 'rf'] },
  { id: 'hams', name: 'Hamstrings', muscles: ['hams'] },
  { id: 'glutes', name: 'Glutes', muscles: ['glute_max', 'glute_med'] },
  { id: 'adductors', name: 'Adductors', muscles: ['adductors'] },
  { id: 'calves', name: 'Calves', muscles: ['gastroc', 'soleus'] },
  { id: 'abs', name: 'Abs and obliques', muscles: ['abs', 'obliques'] },
  { id: 'erectors', name: 'Lower back', muscles: ['erectors'] },
  { id: 'neck', name: 'Neck', muscles: ['neck'] },
  { id: 'small', name: 'Rotator cuff, shins, hip flexors', muscles: ['cuff', 'serratus', 'tib', 'hipflex'] },
];
export const GROUP_OF = Object.fromEntries(GROUPS.flatMap(g => g.muscles.map(m => [m, g.id]))) as Record<Muscle, GroupId>;
export const GROUP_BY_ID = Object.fromEntries(GROUPS.map(g => [g.id, g])) as Record<GroupId, (typeof GROUPS)[number]>;
