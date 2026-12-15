/**
 * PROTOCOLOS OFICIALES - CLUB DEPORTIVO MURANO PUERTO MONTT
 * Para agregar un nuevo protocolo en el futuro, añade un objeto al arreglo CLUB_PROTOCOLS.
 */

const CLUB_PROTOCOLS = [
    {
        id: 'convivencia-conducta',
        title: 'Protocolo de convivencia y conducta deportiva',
        shortTitle: 'Convivencia y Conducta',
        badge: 'Vigente · Ley N.º 19.712 / DS N.º 22',
        summary: 'Normas de respeto, prevención y resguardo para deportistas, profesores, entrenadores, apoderados y acompañantes en entrenamientos, partidos, torneos y viajes.',
        updatedAt: 'Club Murano Puerto Montt',
        sections: [
            {
                number: '1',
                title: 'Alcance y marco normativo',
                paragraphs: [
                    'Este protocolo se aplica a deportistas, profesores, entrenadores, apoderados y acompañantes del Club Murano Puerto Montt durante entrenamientos, partidos, torneos y otras actividades oficiales, dentro y fuera de Puerto Montt. Incluye traslados, alojamientos, camarines, chats y publicaciones vinculados a la actividad del club.',
                    'El Club Murano Puerto Montt es un club federado constituido conforme a la Ley N.º 19.712 y registrado ante el Instituto Nacional de Deportes (IND). El artículo 22 establece el deber de prevenir y sancionar el acoso sexual, el abuso sexual, la discriminación y el maltrato. Este protocolo interno complementa el protocolo general aprobado por el Ministerio del Deporte mediante el Decreto Supremo N.º 22 de 2020 (Ley del Deporte · Decreto Supremo N.º 22).'
                ],
                bullets: []
            },
            {
                number: '2',
                title: 'Conductas exigidas a toda la comunidad',
                paragraphs: [],
                bullets: [
                    'Tratar con respeto a compañeros, rivales, entrenadores, árbitros, familias, personal de recintos y organizadores. Se prohíben los insultos, amenazas, agresiones, burlas, hostigamiento, discriminación, acoso sexual y abuso sexual.',
                    'Se prohíben los bautizos y las novatadas, incluidos los cortes o teñidos de pelo como rito de ingreso, así como cualquier castigo físico o trato humillante.',
                    'Cuidar instalaciones, materiales y pertenencias. Respetar las reglas del recinto y del torneo. Se prohíbe consumir alcohol, cigarrillos, vapers o drogas en actividades oficiales y durante la supervisión de menores.',
                    'Usar los canales del club con respeto. Se prohíbe grabar en camarines, baños o dormitorios y difundir imágenes de menores sin autorización de su representante legal.'
                ]
            },
            {
                number: '3',
                title: 'Jugadores y jugadoras',
                paragraphs: [],
                bullets: [
                    'Llegar a la hora y con la indumentaria indicada. Avisar al entrenador si faltarán, llegarán tarde o presentan una lesión o malestar.',
                    'Cumplir las indicaciones de seguridad y las reglas de juego. Mantener una actitud respetuosa en cancha, banca y graderías. Canalizar las consultas arbitrales por la capitanía cuando lo permitan las reglas del torneo.',
                    'Permanecer con la delegación durante las actividades oficiales. Avisar al adulto responsable y pedir autorización antes de salir del recinto, del transporte o del alojamiento.',
                    'Se prohíben las peleas dentro del equipo y las agresiones contra deportistas del propio club o de otros clubes. La regla incluye insultos, amenazas, burlas y hostigamiento de forma presencial o por chats, mensajes privados y redes sociales. Ante un conflicto, pedir apoyo al entrenador o al adulto responsable.',
                    'Respetar el espacio personal, la privacidad y los límites de los demás. Se prohíben las insinuaciones sexuales, los comentarios sexualizados y los acercamientos o contactos físicos no consentidos. El club promueve el compañerismo y centra sus actividades en entrenar y competir. Durante ellas se deben evitar las manifestaciones íntimas de pareja.'
                ]
            },
            {
                number: '4',
                title: 'Profesores y entrenadores',
                paragraphs: [],
                bullets: [
                    'Planificar actividades adecuadas a la edad y nivel del grupo. Supervisar al equipo, cuidar el uso de implementos y detener la actividad ante una lesión o un riesgo para la integridad de una persona.',
                    'Corregir de forma respetuosa y específica. Se prohíbe gritar para intimidar, ridiculizar, comentar el cuerpo de un deportista en forma denigrante o usar el ejercicio físico como castigo.',
                    'Mantener distancia profesional con cada jugador y jugadora, dentro y fuera de la cancha y en medios digitales. Se prohíben el coqueteo, las insinuaciones sexuales y el uso del rol para buscar vínculos íntimos con deportistas a su cargo. Limitar el contacto físico a lo necesario para enseñar con seguridad o prestar asistencia, explicándolo cuando sea posible.',
                    'Realizar las conversaciones individuales con menores en espacios visibles y usar canales institucionales, con conocimiento del apoderado cuando la comunicación sea individual.',
                    'Registrar los incidentes relevantes e informar al Jefe Técnico. Activar el canal de denuncias ante hechos de acoso sexual, abuso sexual, discriminación o maltrato y adoptar medidas inmediatas de resguardo si hay riesgo.'
                ]
            },
            {
                number: '5',
                title: 'Apoderados y acompañantes',
                paragraphs: [],
                bullets: [
                    'En barras y graderías, alentar desde las zonas habilitadas sin insultos, amenazas, burlas ni cánticos ofensivos. Respetar a las barras rivales y las decisiones arbitrales. Evitar dar instrucciones de juego o ingresar a cancha, banca o camarines sin autorización.',
                    'En traslados y espacios compartidos, como buses, alojamientos y comedores, respetar horarios, descanso, privacidad e indicaciones de la delegación. Cuidar las instalaciones y pertenencias ajenas. Se prohíben las confrontaciones, el hostigamiento y las conductas que pongan en riesgo al grupo.',
                    'Canalizar consultas deportivas en privado con el entrenador y, si persisten, con el Jefe Técnico. Usar directamente el canal de denuncias cuando corresponda, aunque el hecho involucre al entrenador.',
                    'Informar oportunamente condiciones de salud relevantes y mantener actualizados sus datos de contacto. Respetar horarios de entrega y retiro e informar quién está autorizado para retirar al menor.'
                ]
            },
            {
                number: '6',
                title: 'Competencias y viajes',
                paragraphs: [],
                bullets: [
                    'Antes de partir, el club informará itinerario, horarios, responsables, contactos de emergencia y condiciones de traslado y alojamiento. Para menores, recabará autorización escrita y registrará las personas autorizadas para su retiro.',
                    'La persona a cargo de la delegación verificará la asistencia en cada traslado y mantendrá supervisión adulta. Los adultos se alojarán en habitaciones separadas de los menores. Toda entrega anticipada o cambio de traslado debe acordarse con el apoderado y quedar registrado.',
                    'Ante un accidente, extravío u otra emergencia, el adulto a cargo priorizará la atención y el resguardo. Contactará a los servicios de emergencia cuando corresponda y avisará al apoderado y al club.'
                ]
            }
        ]
    }
];
