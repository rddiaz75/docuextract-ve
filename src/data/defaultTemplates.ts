import { DocumentTemplate } from '../types';

export const DEFAULT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'rif-seniat',
    name: 'RIF (SENIAT)',
    description:
      'Registro Único de Información Fiscal con desglose de dirección, Google Maps e inferencia territorial VE',
    category: 'rif',
    fields: [
      {
        id: 'rif-1',
        key: 'rif',
        label: 'Número de RIF',
        type: 'text',
        instruction:
          'Extrae el número de RIF en formato oficial SENIAT con guiones (ej. J-12345678-9, V-12345678-0, G-20000123-4).',
      },
      {
        id: 'rif-2',
        key: 'razon_social',
        label: 'Razón Social / Nombre',
        type: 'text',
        instruction:
          'Extrae el nombre completo del contribuyente o razón social exactamente como figura en el comprobante.',
      },
      {
        id: 'rif-3',
        key: 'domicilio_fiscal',
        label: 'Domicilio Fiscal',
        type: 'text',
        instruction:
          'Extrae la dirección fiscal completa exactamente como aparece escrita en el RIF.',
      },
      {
        id: 'rif-4',
        key: 'estado',
        label: 'Estado',
        type: 'text',
        instruction:
          'Analiza el domicilio fiscal e infiere el Estado oficial de Venezuela (o Distrito Capital / Dependencias Federales).',
        isInferred: true,
      },
      {
        id: 'rif-5',
        key: 'municipio',
        label: 'Municipio (Inferido)',
        type: 'text',
        instruction:
          'Deduce el Municipio oficial de Venezuela basándote en la urbanización, sector, avenida o ciudad del domicilio fiscal.',
        isInferred: true,
      },
      {
        id: 'rif-6',
        key: 'parroquia',
        label: 'Parroquia (Inferida)',
        type: 'text',
        instruction:
          'Deduce la Parroquia oficial de Venezuela basándote en la dirección fiscal exacta (urbanización, calle o código postal).',
        isInferred: true,
      },
      {
        id: 'rif-7',
        key: 'sector',
        label: 'Sector / Urbanización',
        type: 'text',
        instruction:
          'Extrae o infiere la urbanización, sector, zona o barrio del domicilio fiscal (ej. Urb. Los Palos Grandes).',
      },
      {
        id: 'rif-8',
        key: 'av_calle',
        label: 'Av. o Calle',
        type: 'text',
        instruction:
          'Extrae la avenida, calle, carrera o vereda del domicilio fiscal (ej. Av. Francisco de Miranda).',
      },
      {
        id: 'rif-9',
        key: 'edificio_casa',
        label: 'Edificio o Casa',
        type: 'text',
        instruction:
          'Extrae el nombre o número del edificio, quinta, casa, torre o centro comercial.',
      },
      {
        id: 'rif-10',
        key: 'piso',
        label: 'Piso',
        type: 'text',
        instruction:
          'Extrae el piso, nivel, oficina o local si aparece en la dirección (ej. Piso 4, PB).',
      },
      {
        id: 'rif-11',
        key: 'codigo_postal',
        label: 'Código Postal',
        type: 'text',
        instruction:
          'Extrae el código postal IPOSTEL de 4 dígitos si aparece o infiérelo según la parroquia/zona (ej. 1060).',
        isInferred: true,
      },
      {
        id: 'rif-12',
        key: 'punto_referencia',
        label: 'Punto de Referencia',
        type: 'text',
        instruction:
          'Indica un punto de referencia cercano conocido (plaza, estación de metro, centro comercial o esquina emblemática) para ubicar la dirección.',
        isInferred: true,
      },
      {
        id: 'rif-13',
        key: 'fecha_inscripcion',
        label: 'Fecha de Inscripción',
        type: 'date',
        instruction:
          'Extrae la fecha de inscripción ante el SENIAT en formato DD/MM/AAAA.',
      },
      {
        id: 'rif-14',
        key: 'fecha_vencimiento',
        label: 'Fecha de Vencimiento',
        type: 'date',
        instruction:
          'Extrae la fecha de vencimiento del RIF en formato DD/MM/AAAA.',
      },
    ],
  },
  {
    id: 'cedula-ve',
    name: 'Cédula de Identidad (V/E)',
    description: 'Documento de identidad venezolano (SAIME) con edad calculada',
    category: 'cedula',
    fields: [
      {
        id: 'ced-1',
        key: 'nacionalidad',
        label: 'Nacionalidad (V/E)',
        type: 'text',
        instruction: 'Extrae únicamente la letra V (Venezolano) o E (Extranjero).',
      },
      {
        id: 'ced-2',
        key: 'cedula',
        label: 'Número de Cédula',
        type: 'number',
        instruction:
          'Extrae solo los dígitos del número de cédula, sin puntos, comas ni guiones.',
      },
      {
        id: 'ced-3',
        key: 'nombres',
        label: 'Nombres',
        type: 'text',
        instruction:
          'Extrae únicamente los nombres completos tal como aparecen en la cédula (separados de los apellidos).',
      },
      {
        id: 'ced-4',
        key: 'apellidos',
        label: 'Apellidos',
        type: 'text',
        instruction:
          'Extrae únicamente los apellidos completos tal como aparecen en la cédula (separados de los nombres).',
      },
      {
        id: 'ced-5',
        key: 'fecha_nacimiento',
        label: 'Fecha de Nacimiento',
        type: 'date',
        instruction: 'Extrae la fecha de nacimiento en formato DD/MM/AAAA.',
      },
      {
        id: 'ced-6',
        key: 'edad',
        label: 'Edad',
        type: 'number',
        instruction:
          'Calcula la edad actual en años cumplidos a partir de la fecha de nacimiento.',
        isInferred: true,
      },
      {
        id: 'ced-7',
        key: 'estado_civil',
        label: 'Estado Civil',
        type: 'text',
        instruction:
          'Extrae el estado civil (Soltero/a, Casado/a, Divorciado/a, Viudo/a) si está visible.',
      },
    ],
  },
  {
    id: 'contacto-bancario',
    name: 'Cuenta Bancaria / Contacto',
    description:
      'Foto o captura con número de cuenta, correo electrónico o teléfono',
    category: 'contacto_bancario',
    fields: [
      {
        id: 'cta-1',
        key: 'numero_cuenta',
        label: 'Número de Cuenta',
        type: 'number',
        instruction:
          'Extrae el número de cuenta bancaria (20 dígitos en Venezuela o el número visible), sin espacios ni guiones.',
      },
      {
        id: 'cta-2',
        key: 'banco',
        label: 'Banco',
        type: 'text',
        instruction:
          'Extrae el nombre del banco si aparece en la imagen o dedúcelo del código bancario inicial (ej. 0102 Venezuela, 0105 Mercantil, 0108 Provincial, 0134 Banesco).',
      },
      {
        id: 'cta-3',
        key: 'correo',
        label: 'Correo Electrónico',
        type: 'text',
        instruction:
          'Extrae la dirección de correo electrónico si aparece en la imagen.',
      },
      {
        id: 'cta-4',
        key: 'telefono',
        label: 'Teléfono',
        type: 'text',
        instruction:
          'Extrae el número de teléfono (ej. 0414..., 0412..., 0424..., 0212...) si aparece en la imagen.',
      },
    ],
  },
  {
    id: 'documento-constitutivo',
    name: 'Documento Constitutivo',
    description:
      'Acta o Documento Constitutivo — Se adjunta al expediente sin extracción de datos',
    category: 'constitutivo',
    skipExtraction: true,
    fields: [],
  },
];
