# Changelog

## [0.9.0](https://github.com/laendoor/academika/compare/v0.8.0...v0.9.0) (2026-12-25)


### Features

* **analytika:** evolución de alumnos por carrera ([d415b77](https://github.com/laendoor/academika/commit/d415b778858b2c4935e7000eeb559556b3b6af38))
* **analytika:** métrica de inscripciones con su proyección ([1ed2174](https://github.com/laendoor/academika/commit/1ed21749c5007d64ca4415b6936cd75daee188d7))
* **web:** card de Inscripciones en el Studio ([2b10b52](https://github.com/laendoor/academika/commit/2b10b5279f3c19064e97da85edfaf2e2eb4f10bc))


### Bug Fixes

* **analytika:** un entero con dígitos Unicode es un parámetro inválido, no un 500 ([d5ae70e](https://github.com/laendoor/academika/commit/d5ae70e7ba8fb3f578344d958fb229c6a7faf59c))
* **web:** el eje de Inscripciones llega al bigote de la proyección ([7615f91](https://github.com/laendoor/academika/commit/7615f917a9d23dd7d9069afcbd5731d09eb85ea2))
* **web:** la lista de Inscripciones no bloquea las carreras en la otra tab ([9f295e5](https://github.com/laendoor/academika/commit/9f295e549a0016dcb02ce6e1adb4e4295e40396e))
* **web:** la proyección no aparece si el rango de años termina antes ([22066e2](https://github.com/laendoor/academika/commit/22066e20ff8507f9647f3eaa10182ca9be9df4f1))

## [0.8.0](https://github.com/laendoor/academika/compare/v0.7.0...v0.8.0) (2026-12-14)


### Features

* **analytika:** avance agregado de una carrera con drill-down ([2c2a989](https://github.com/laendoor/academika/commit/2c2a9893e894297e97450b961ac3dc64c2c677f3))
* **analytika:** avance con tope de optativas y talleres del plan ([6c2e699](https://github.com/laendoor/academika/commit/6c2e699f06b26faa3baf2f6460154f6772d1caea)), refs [#186](https://github.com/laendoor/academika/issues/186)
* **analytika:** materias pendientes en la historia académica ([5be765b](https://github.com/laendoor/academika/commit/5be765bef4bf0ce680e1bf0a74963df92d41a4bc))
* **analytika:** métrica de deserción por cohorte ([7d958da](https://github.com/laendoor/academika/commit/7d958da59f9049a2856e6016d545f2dbf448c47a))
* **analytika:** métrica de ritmo y eficiencia por cuatrimestre ([9986051](https://github.com/laendoor/academika/commit/998605162da864bea857ef3218b7f56e025f4518))
* **analytika:** serie esperada de materias por cuatrimestre del plan ([119cf6e](https://github.com/laendoor/academika/commit/119cf6eaaa67328dc1168d646131ad2c100dd70e))
* **analytika:** subrangos por materias y rangos más finos en avance ([b8b2411](https://github.com/laendoor/academika/commit/b8b2411b61483e2e96f33a10b8903c31d5b089e9))
* **api:** borrar los datos importados de Guaraní (solo admin) ([c2054a7](https://github.com/laendoor/academika/commit/c2054a73c042cc798f1bdf82b6d44068220e177b)), refs [#186](https://github.com/laendoor/academika/issues/186)
* **api:** importar el cuatrimestre sugerido y rotular los cuatrimestres del plan ([3e7f0b7](https://github.com/laendoor/academika/commit/3e7f0b74d889fb89690d930b2515f78948535029))
* **api:** importar inscripciones a carrera desde un CSV propio ([59a1127](https://github.com/laendoor/academika/commit/59a1127802fedf8b8702ec80cdb3d9bd22c9ed7e))
* **api:** reglas de complejidad C90 y PLR en ruff ([17f3c06](https://github.com/laendoor/academika/commit/17f3c06ce7d3a674041f0b55a0d668bf431d8312)), refs [#194](https://github.com/laendoor/academika/issues/194)
* **data:** estructura del set sintético (carreras, materias, planes) ([4ab2d67](https://github.com/laendoor/academika/commit/4ab2d67c515526a4784b846940c3bb1ba58b8afd)), refs [#186](https://github.com/laendoor/academika/issues/186)
* **data:** generador del set sintético de TPI y LI ([c79ae39](https://github.com/laendoor/academika/commit/c79ae39bb14a83f37ed257a0cf4052ed313dfccb)), refs [#186](https://github.com/laendoor/academika/issues/186)
* **data:** sintéticos de inscripciones a carrera desde 2007 ([e820f67](https://github.com/laendoor/academika/commit/e820f67d35ed2c87b0f37a17e844a445ed42a131))
* **db:** cuatrimestres del plan rotulados por ciclo ([2b0af54](https://github.com/laendoor/academika/commit/2b0af54b2dd53e38f5712c193a654c3d59757bde))
* **db:** núcleo por plan-materia y mapeo de los códigos del export ([afd2e69](https://github.com/laendoor/academika/commit/afd2e698ded30df8b1191271005f0908e2341c64)), refs [#186](https://github.com/laendoor/academika/issues/186)
* **web:** avance agregado con drill-down y controles en cascada ([038c308](https://github.com/laendoor/academika/commit/038c308512f42425ee9494a22ef0b01605745866))
* **web:** botón para borrar los datos importados ([bec859c](https://github.com/laendoor/academika/commit/bec859c72a48bc58147b3ade515fa866fe36534c)), refs [#186](https://github.com/laendoor/academika/issues/186)
* **web:** card de deserción por cohorte en el Studio ([2fc52cc](https://github.com/laendoor/academika/commit/2fc52ccc1f9b87954f345dfcc0e57cf1351ef9c3))
* **web:** complejidad cognitiva gateada en biome ([982451a](https://github.com/laendoor/academika/commit/982451a90de96bb26f3b616c7e5887608cd0c7ca)), refs [#194](https://github.com/laendoor/academika/issues/194)
* **web:** explicar la lista vacía al filtrar inscripciones a carrera por cuatrimestre ([163a83a](https://github.com/laendoor/academika/commit/163a83a520a0310658a768e4d3e1268c4389b6ea))
* **web:** filtro de cuatrimestres de atraso en el chart de ritmo ([3e00612](https://github.com/laendoor/academika/commit/3e00612fe2461002656ed17bb0f9e6d35bfe9778))
* **web:** gráfico por cuatrimestre en la historia del alumno ([bb3fd60](https://github.com/laendoor/academika/commit/bb3fd60090c57393f8f5c82aaaaeea08981bc212))
* **web:** helper proxy para las rutas del BFF ([104cead](https://github.com/laendoor/academika/commit/104cead8d1137ae97fa50b829972927d39a9ec7e))
* **web:** historia del alumno como último nivel del avance ([77bdbee](https://github.com/laendoor/academika/commit/77bdbee24c8efd4db44d0fcfa686d065c65b7bd3))
* **web:** hoja del avance apilada y controles más claros ([618d185](https://github.com/laendoor/academika/commit/618d185c719220f91db56019132e8c45f790a19b))
* **web:** logo de Académika en el header, el login y el favicon ([e1c0396](https://github.com/laendoor/academika/commit/e1c0396031410955d990be2ad43cbf3a815f94d3))
* **web:** modal de métricas a pantalla completa y avance recuperable ([4819fb7](https://github.com/laendoor/academika/commit/4819fb737f5ad280707cf9f96b8207a962b51985))
* **web:** resumen de filtros estándar en las cards de métricas ([f641c91](https://github.com/laendoor/academika/commit/f641c9142585b0afa18e52f237398b9085aad059))
* **web:** ritmo del segmento de Avance contra el plan ([0a2aa61](https://github.com/laendoor/academika/commit/0a2aa6118b54c532a491a75f01cb839bba49c57b))
* **web:** sacar la card de historia académica de Studio ([fca78bd](https://github.com/laendoor/academika/commit/fca78bd3306efd0b9c35eb61f97a81b8f25401ee))
* **web:** tab de inscripciones a carrera en el Admin ([aa49d5d](https://github.com/laendoor/academika/commit/aa49d5d74f4fa1950652b21f50f1e4a3462cae2c))
* **web:** tab Ritmo en la cohorte de Deserción ([e02acf0](https://github.com/laendoor/academika/commit/e02acf082e63509cc79dedb7de1b96b3dd203517))
* **web:** tab Ritmo en la ficha del alumno ([83aeb15](https://github.com/laendoor/academika/commit/83aeb153d0432c30d727f3dcd3eb1ce36a83603b))


### Bug Fixes

* **analytika:** acotar y validar en ASCII el total de un subrango por materias ([88417e0](https://github.com/laendoor/academika/commit/88417e0f9b821791ebf0a6c85918e1f047d03d3d))
* **analytika:** los grupos electivos fuera de núcleo se etiquetan optativas y talleres ([37f8b8e](https://github.com/laendoor/academika/commit/37f8b8ed95fbdd06f929a15afb88099a131286ff))
* **analytika:** no listar electivas de planes sin requisitos en la historia ([facdb01](https://github.com/laendoor/academika/commit/facdb01e5c7383778eccdc0c8e3bc34c7963cd45))
* **analytika:** período de cursada desde Guaraní y del ingreso por calendario lectivo ([fdb5a7d](https://github.com/laendoor/academika/commit/fdb5a7def1f39019fa024aab7ddb00277290aea7))
* **api:** aceptar CSV con BOM en el upload de Guaraní ([c574818](https://github.com/laendoor/academika/commit/c5748186166c9a0de851508aedf4643ec2b3e71d))
* **api:** el reset y su log_event van en la misma transacción ([54a1118](https://github.com/laendoor/academika/commit/54a111803e6044de5ddda8d28ce5dde4c4d5f1ad))
* **api:** una baja a rechazada libera el lugar sin importar el orden del archivo ([38d67ba](https://github.com/laendoor/academika/commit/38d67ba90b1e6690fd12929b7920aa056d7c507a))
* dejar en verde ruff y vitest del CI ([a0dc6e6](https://github.com/laendoor/academika/commit/a0dc6e687fb239c6acbd0a058efa47991f822a9f))
* **tools:** el generador de datos sintéticos importa de notas.py y planes.py ([492e3b5](https://github.com/laendoor/academika/commit/492e3b5693974d2223f448b768c4448227bb12b9))
* **web:** deserción baja al detalle de una cohorte desde la fila o la barra, también comparando ([aeeec26](https://github.com/laendoor/academika/commit/aeeec26b05e45cd061446858a975ed8b1279da7a))
* **web:** el rango de atraso vive junto a hidden y se resetea con él ([8e9b807](https://github.com/laendoor/academika/commit/8e9b8076ddb5bbd74a10f6f1467296b2aaebddba))
* **web:** el rango de cohortes de deserción exige que estén completas en todas las carreras comparadas ([e6d9fd9](https://github.com/laendoor/academika/commit/e6d9fd9e2f1a32fdc9eb656163896ece84ebc709))
* **web:** la eficiencia de la tooltip sale en porcentaje ([073edf5](https://github.com/laendoor/academika/commit/073edf56bac25be04c35a751dba50b0c5c7a0807))
* **web:** mandar al login con la sesión vencida y volver a la página ([490ef33](https://github.com/laendoor/academika/commit/490ef3327a0ce45ea96e1c9b19982dd57721d1f9))
* **web:** marcar la promesa de avance como ignorada ([eb733e3](https://github.com/laendoor/academika/commit/eb733e3c9ff6b68f5021f3855e8dca435b72f94c))
* **web:** matchear /api/ con barra en el proxy ([836c6bd](https://github.com/laendoor/academika/commit/836c6bdeb4f613c3a2380fa80ea72e0001fdc91d))
* **web:** mensaje de historia vacía y effect del avance sin ida y vuelta por JSON ([51451fc](https://github.com/laendoor/academika/commit/51451fcf916a730bb838210e724d5cfc8cafeac9))
* **web:** no volver a rutas del BFF después del login ([d73b847](https://github.com/laendoor/academika/commit/d73b84721c60497292360d6f93ed17e4ef9cc09a))
* **web:** pasar por signout ante un 401 para cortar el loop de un usuario desactivado ([a1ccf27](https://github.com/laendoor/academika/commit/a1ccf27db788b0b1b0bead02d653b3f0707ee353))
* **web:** renovar el access token también en las llamadas al BFF ([f20806a](https://github.com/laendoor/academika/commit/f20806a85d5d30df03532d004290409337336ac6))
* **web:** subir el tope de body del proxy para el upload de Guaraní ([9816e18](https://github.com/laendoor/academika/commit/9816e18bef376dc30eddb17a3f0b983642a3c15b))
* **web:** título accesible en el favicon para el lint de biome ([1719c52](https://github.com/laendoor/academika/commit/1719c52702081d72e02f6f8a47f2ece475a608b1))
* **web:** un segmento nuevo arranca en la tab Alumnos ([544aeb6](https://github.com/laendoor/academika/commit/544aeb67262e3e03e304d38e6e38ec67eb63341e))


### Performance Improvements

* **api:** el importador de Guaraní hace el upsert del historial en batch ([5e0474a](https://github.com/laendoor/academika/commit/5e0474ae5baaa2bd71a85e385a77c84969e537aa)), refs [#215](https://github.com/laendoor/academika/issues/215)

## [0.7.0](https://github.com/laendoor/academika/compare/v0.6.0...v0.7.0) (2026-12-04)

### Features

* **analytics:** analytics router with list and run endpoints ([5e015e6](https://github.com/laendoor/academika/commit/5e015e6f1d8c83d5dc834e34fb6edae41d220394))
* **analytics:** analytika engine with metric contract, registry and smoke metric ([94b8790](https://github.com/laendoor/academika/commit/94b8790b52ee10129cd65e47bc641f011ef49663))
* **analytics:** metadata de params por métrica en GET /analytics ([d966253](https://github.com/laendoor/academika/commit/d966253dfeab7c62ff8968b811a7afaac3cb2ed5)), references [#162](https://github.com/laendoor/academika/issues/162) [#156](https://github.com/laendoor/academika/issues/156)
* **analytika:** add historia, promedios and avance metrics ([ade4cd2](https://github.com/laendoor/academika/commit/ade4cd2b789adc54c49c550e8ec80bf37a543332))
* **analytika:** widen metric result and add academic rules ([68f5163](https://github.com/laendoor/academika/commit/68f5163f11c71ec60305065dc2f4da1067a2334d))
* **api:** add search endpoints for alumnos and materias ([f02476e](https://github.com/laendoor/academika/commit/f02476ed92471b355956a623e737a24bbc79c63e))
* **api:** search alumnos and materias without accents or ñ ([5e03227](https://github.com/laendoor/academika/commit/5e0322733b085c3a0e4ff4aef89c164dfe0b8251))
* **api:** workspace read model for cursadas and student detail ([b9081e0](https://github.com/laendoor/academika/commit/b9081e04b4da6b4e736d2112b5e4167d1a62adc4))
* **cli:** add lyka command parser with unit tests ([1cb80ef](https://github.com/laendoor/academika/commit/1cb80efcbc8612c56c6c0b57ed101dfd8cc257be))
* **cli:** add lyka REPL with autocomplete and tabulated output ([cddc70a](https://github.com/laendoor/academika/commit/cddc70ad4db407392b9337ab6eb4185d5053701a))
* **datos-prueba:** extend history with failing and pending cases ([f0387f2](https://github.com/laendoor/academika/commit/f0387f26da7f1a3d64c4a6fc12bfe03a6249786c)), references [#96](https://github.com/laendoor/academika/issues/96)
* **import:** store materia area for avance breakdowns ([f310fef](https://github.com/laendoor/academika/commit/f310fef1115026b5b37d462e749e6ea4596ce036))
* **search:** code en el hit de alumnos y suggestionProps compartido ([38e13fe](https://github.com/laendoor/academika/commit/38e13fefbe1e1decc458b5c81c2dce68361314f7))
* **seeds:** create a dev admin user in seed-dev ([36087f3](https://github.com/laendoor/academika/commit/36087f3ca93d0072b4f454797ff06703a7819e2d))
* **web:** add sage palette and app fonts in theme ([0ced873](https://github.com/laendoor/academika/commit/0ced8733fdf669045d93df6da784dad1339b8d47))
* **web:** admin sobre Mantine ([61d04c1](https://github.com/laendoor/academika/commit/61d04c1bfe41014359f0c3155d0e5ffb3ffd1dd0))
* **web:** autocomplete the alumno and materia filters ([3b30c41](https://github.com/laendoor/academika/commit/3b30c419a7d30e5462b22a860e6ad30fafa40908))
* **web:** base de Mantine con el theme Petróleo + Pantone 187 ([3783e52](https://github.com/laendoor/academika/commit/3783e5240dfade94c7222116c9627743c8152cf2)), references [#0F6E73](https://github.com/laendoor/academika/issues/0F6E73) [#B01C2E](https://github.com/laendoor/academika/issues/B01C2E) [#111718](https://github.com/laendoor/academika/issues/111718)
* **web:** cursadas and enrollment backoffice page with student detail ([76e2e77](https://github.com/laendoor/academika/commit/76e2e771e59b4ee01cf8f75b6691d5625b48f180))
* **web:** cursadas api client, lookup routes and hooks ([0e2ae9e](https://github.com/laendoor/academika/commit/0e2ae9ef73bbf9cade0a24777d75de0ae5a0f271))
* **web:** move the app to the sage palette and brand surfaces ([fdd2be2](https://github.com/laendoor/academika/commit/fdd2be2856ca2bbd7016f471e1d303b20fae0f04))
* **web:** proxy y cliente de analytics ([197c9eb](https://github.com/laendoor/academika/commit/197c9ebb23dd412ea9a398dbe81bc42750ee5be7))
* **web:** rebuild Modal, Tabs and Combobox on radix ([0ae35d7](https://github.com/laendoor/academika/commit/0ae35d7334bcabdaa50bc1860e786de5d32747c8))
* **web:** shell y pantallas de auth sobre Mantine ([74cb678](https://github.com/laendoor/academika/commit/74cb6785d62d1324083a002f5888752eacd9035e))
* **web:** Studio con cards de métricas, modal y gráfico de avance ([54ded69](https://github.com/laendoor/academika/commit/54ded69402b64aa6a6527ee77aafb6d3b26e4dba))
* **web:** workspace sobre Mantine y baja de components/ui ([e229195](https://github.com/laendoor/academika/commit/e22919525f91ffaabf55209e260ab59c5321216d))

### Bug Fixes

* **cli:** pass DATABASE_URL from make lyka like other db targets ([53bd74a](https://github.com/laendoor/academika/commit/53bd74a75809bb1bf3463c10a133be93ace1f9fa))
* **config:** anchor env_file to app dir so tests never leak root .env ([7034145](https://github.com/laendoor/academika/commit/7034145ad2aa5bf1b28b8fda4040d8e6005bfbff))
* **infra:** build de la imagen de api con el workspace de uv ([79680a3](https://github.com/laendoor/academika/commit/79680a31e2e7cd13e366f3368b4f65f3a40defc3))
* **infra:** node_modules de web renovado en cada make dev ([d379493](https://github.com/laendoor/academika/commit/d379493c96f7faa015604c631495f3a4e82f3ac4))
* **infra:** stack de dev en docker con web funcionando ([7d37129](https://github.com/laendoor/academika/commit/7d37129b3315eda4b79e8e09e2af8c07561cb992))
* **infra:** stage dev de web corre como node ([90377af](https://github.com/laendoor/academika/commit/90377af7b618ffa895f8e917d1ed5082b09fa20e))
* **release:** sincronizar version de uv.lock en el hook after:bump ([9e8abd7](https://github.com/laendoor/academika/commit/9e8abd7eb07e59d189f43e86907b9fe601c50b8d))
* **studio:** findings de la review del PR [#173](https://github.com/laendoor/academika/issues/173) ([58b37a5](https://github.com/laendoor/academika/commit/58b37a540085824a3a3f18fd4c1393b44ab239de))
* **web:** debounce the year filter and show the estado lookup error ([d1a7bd0](https://github.com/laendoor/academika/commit/d1a7bd0706299340b15f8aebfd9a235a28a2efca))
* **web:** keep the combo index in range and close two contrast gaps ([a54faed](https://github.com/laendoor/academika/commit/a54faedb676b1ee1d92911096f0dcb18c74ecd74))
* **web:** pin turbopack root to apps/web for dual lockfiles ([5dadf2a](https://github.com/laendoor/academika/commit/5dadf2aed81ed7e157ff3bef429af190a90e5d1d))

## [0.6.0](https://github.com/laendoor/academika/compare/v0.5.0...v0.6.0) (2026-10-13)

### Features

* **admin:** cards de carreras y planes en dashboard ([540a189](https://github.com/laendoor/academika/commit/540a189b99f6e06422da81192ac16ee8d86eb0f1))
* **admin:** dashboard en grilla 2x2 con orden Carreras/Materias/Planes/Estudiantes ([fabc397](https://github.com/laendoor/academika/commit/fabc3975960307c346e70bbf052f43c533d477e9))
* **admin:** totales de carreras y planes en useAdminStats ([7905680](https://github.com/laendoor/academika/commit/79056800d4cac25862a7b70094d38e6babfd57a9))
* **api:** hash, preview y email en log de imports ([09914f9](https://github.com/laendoor/academika/commit/09914f9df72618076eacb5b137e982e60175707e))
* **carreras:** listado admin con hook, pagina y link en sidebar ([4711b12](https://github.com/laendoor/academika/commit/4711b12de7f10a90bc49ce6ce6a1ff6a2648f3bd))
* **carreras:** proxy BFF con passthrough de query y propagacion de status ([e5e7b5f](https://github.com/laendoor/academika/commit/e5e7b5f7e1c515a3ce8a820065495fe8225fbd28))
* **correlativas:** endpoint GET con filtro por materia + respuesta expandida ([6d30786](https://github.com/laendoor/academika/commit/6d30786d407110d421c63de3f1c812c9f5676b17))
* **correlativas:** pagina admin con filtro por materia + proxy BFF ([2a3fc00](https://github.com/laendoor/academika/commit/2a3fc00cd14c89267879455b96d17adff5403b42))
* **db:** migracion cursadas.creditos ([eace9f3](https://github.com/laendoor/academika/commit/eace9f386c1e2b0bcc7a9954cdc314d0cab96a6b))
* **import:** parsear nucleo y creditos de planes ([f997c47](https://github.com/laendoor/academika/commit/f997c47ef244bcabc8a457adc49a14913783f4b9))
* **import:** persistir nucleo/creditos en Materia y credits en Cursada ([3c70641](https://github.com/laendoor/academika/commit/3c706414e31e410d163ab50d8f8644e4fb428092))
* **lookups:** exponer nivel-carrera y nucleo-carrera ([#67](https://github.com/laendoor/academika/issues/67)) ([0a97d48](https://github.com/laendoor/academika/commit/0a97d48da69f821e8f4967f145edf77e15694216))
* **planes:** detalle con materias y filtro por carrera ([b418bb7](https://github.com/laendoor/academika/commit/b418bb7a6f1b0267739ec33ebdbdb47816c2f939))
* **web:** BFF y hooks de planes con filtro por carrera ([4f85c07](https://github.com/laendoor/academika/commit/4f85c0705285849f0916cc5c18b5e17ab1fd380a))
* **web:** detalle expandible de importaciones ([22995c4](https://github.com/laendoor/academika/commit/22995c4b56c25887d522267b70a3e493faea8a67))
* **web:** historial de imports en formato log ([1382555](https://github.com/laendoor/academika/commit/1382555f2ec2f578e75b78d59203dd52f2dc523b))
* **web:** pagina admin de planes con modal de materias ([9fb6004](https://github.com/laendoor/academika/commit/9fb60044570775f59d004241b27b60221943c851))
* **web:** unifica historial en /admin/importar ([60c8c83](https://github.com/laendoor/academika/commit/60c8c837c0194df92c18d0f0293ce4aa8f801e06))

### Bug Fixes

* **ci:** after_n_builds en codecov.yml notify, fuera del action ([0b56199](https://github.com/laendoor/academika/commit/0b56199839db031511aba8906f520f15d9f296f8))
* **review:** BFF mapea detail a error, valida skip/limit y testea rama 500 ([de2f758](https://github.com/laendoor/academika/commit/de2f7581061e844f29b56afcd274185532349aaf))
* **review:** carrera embebida, race en modal y encoding ([7a93cff](https://github.com/laendoor/academika/commit/7a93cff7d74e6225832d7fce736c368549feea76))
* **review:** helper list/orders, annotations y asserts ⊆ en lookups ([#67](https://github.com/laendoor/academika/issues/67)) ([e655149](https://github.com/laendoor/academika/commit/e6551499cf5fcd7095358a3065987380323195ff))
* **review:** int seguro, no NULL-clobber, test integracion, menores ([ab774bc](https://github.com/laendoor/academika/commit/ab774bc4afa10131ad606534cb1848a050443c21))
* **review:** modal, icono único, grilla, sample 50 y WS en dev ([61ebefd](https://github.com/laendoor/academika/commit/61ebefdb2d0d55efb8782e6dc60a3e1a5d54a473))
* **review:** propagar 4xx en BFF, cota Query, empty con error, sin estado espejo, aria, tipos, asserts whereclause ([c6eae3d](https://github.com/laendoor/academika/commit/c6eae3d0c38b151436a92bf0d51a0463586866ba))
* **review:** restaurar metadata en docstring de migracion ([2127179](https://github.com/laendoor/academika/commit/2127179373f6ebd6093d136a3b767b4ef318e241))
* **review:** session close, millis Safari y drop de truncated ([ee953f7](https://github.com/laendoor/academika/commit/ee953f783da381ec0ad706b20014d1b96953d8ae))
* **review:** WS en ISO, fecha plana, expand directo y muestra de omitidas ([1692ac9](https://github.com/laendoor/academika/commit/1692ac9028a0351f9aeabbf10f8a71895ac5ad06))
* **version:** update academika-api version to 0.5.0 ([ff1ce3e](https://github.com/laendoor/academika/commit/ff1ce3ec717257beaa02fd76fbdf39b6afaf5a52))
* **web:** aviso de recorte también en filas viejas ([39c0952](https://github.com/laendoor/academika/commit/39c0952ff6c785333c4a76ec4d8a2cc79d77d3b4))
* **web:** orden de imports en SourcesList ([0f82db9](https://github.com/laendoor/academika/commit/0f82db9205923971e154a05364db69f74cde6126))
* **web:** tooltip explicativo de estado en el icono ([93b6354](https://github.com/laendoor/academika/commit/93b635480bb6c50ee68eb7418d4166b693217598))

## [0.5.0](https://github.com/laendoor/academika/compare/v0.4.0...v0.5.0) (2026-10-12)

### Features

* **auth:** dominios permitidos configurables vía settings ([#71](https://github.com/laendoor/academika/issues/71)) ([77531dd](https://github.com/laendoor/academika/commit/77531ddfee76fc698fcf1a534572481245619a7d))
* **backoffice:** versión + sha en sidebar vía build-args ([#81](https://github.com/laendoor/academika/issues/81)) ([121d1fe](https://github.com/laendoor/academika/commit/121d1fe5c4402caeb2218bbeb96d613097a5b80e))

## [0.4.0](https://github.com/laendoor/academika/compare/v0.3.0...v0.4.0) (2026-10-11)

### Features

* **admin:** tabla de settings genérica + UI backoffice ([#49](https://github.com/laendoor/academika/issues/49)) ([113845a](https://github.com/laendoor/academika/commit/113845a281ee545cdcaf8e05e45a43cdc4d52d79))

### Bug Fixes

* **infra:** rate-limit de /logs/ apto para carga de pagina (10r/s, burst 30) ([27d99c1](https://github.com/laendoor/academika/commit/27d99c133b527df10949e551ebdc029340508a5c))
* **review:** self-review [#49](https://github.com/laendoor/academika/issues/49) — draft persistente, rollback, encode key, validación ([#49](https://github.com/laendoor/academika/issues/49)) ([5b38ec4](https://github.com/laendoor/academika/commit/5b38ec4be20c5130937cf91b957a65cd872eab6b))

## [0.3.0](https://github.com/laendoor/academika/compare/v0.2.8...v0.3.0) (2026-10-11)

### Features

* **api:** admin-only delete user with self-delete and log-events guards ([e9ae3dd](https://github.com/laendoor/academika/commit/e9ae3ddfc54ee5f0456ae74fbb8b142990c4aeca))
* **api:** expose user-roles lookup and protect lookups endpoints ([65c2b2b](https://github.com/laendoor/academika/commit/65c2b2bfb6fc2d9a43201c8701404c9d90e499fd))
* **api:** protect CRUD endpoints with dir+admin auth ([4b4140e](https://github.com/laendoor/academika/commit/4b4140ebf5347cce81ec86f0127385a50247c1e9))
* **infra:** log viewer Dozzle en /logs/ ([#41](https://github.com/laendoor/academika/issues/41)) ([1446f68](https://github.com/laendoor/academika/commit/1446f68835a696ef2a5aadc6d24fbfda6127aafe))
* **web:** add delete user action to admin users panel ([d4724ee](https://github.com/laendoor/academika/commit/d4724eefda81a1069085ef4d0d996e673a623edf))
* **web:** add invite client and BFF proxies for user roles ([8a6d408](https://github.com/laendoor/academika/commit/8a6d408bb24b094807c68b6808e95a2067293fa4))
* **web:** add invite user form to admin users panel ([9807ec9](https://github.com/laendoor/academika/commit/9807ec979576186be5cf6bf65205408023fc2cb1))

### Bug Fixes

* **review:** address PR [#77](https://github.com/laendoor/academika/issues/77) comments ([93b80f7](https://github.com/laendoor/academika/commit/93b80f7663d8ca4748ef72ec8bb5982043284210))

## [0.2.8](https://github.com/laendoor/academika/compare/v0.2.7...v0.2.8) (2026-09-20)

## [0.2.7](https://github.com/laendoor/academika/compare/v0.2.6...v0.2.7) (2026-08-23)
