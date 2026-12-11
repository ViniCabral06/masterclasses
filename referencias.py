# -*- coding: utf-8 -*-
"""Referências bibliográficas (ABNT NBR 6023:2018) de cada aula de cada master.

Gera _tema/referencias.json, que o _tema/segmentos.js mostra na barra lateral
(bloco "Fontes" › "📚 Referências", aula por aula).

REGRA: slide NÃO é fonte. Slide é o guia de montagem do material. Aqui só entra
livro, artigo, diretriz/manual do Ministério da Saúde, documento de sociedade
médica, lei/resolução e site de instituição (com link). Resumo de turma também
não é fonte.

Aula nova: acrescente a aula em AULAS[<chave>] com as chaves de R que a embasam
(livro-texto da disciplina + diretrizes/documentos citados no conteúdo) e rode
    python referencias.py
Na Patologia, as fontes das imagens de cada aula (lista "Referências das imagens"
dentro de aulas/<aula>.html) entram sozinhas.
"""
import html as H
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
ACESSO = '5 dez. 2026'


def web(txt, url):
    return f'{txt} Disponível em: {url}. Acesso em: {ACESSO}.'


# ---------------------------------------------------------------- catálogo
R = {
    # ---- Patologia
    'fr_sbc': 'BARBOSA, P. J. B. et al. Diretrizes brasileiras para o diagnóstico, tratamento e prevenção da febre reumática. <b>Arquivos Brasileiros de Cardiologia</b>, São Paulo, v. 93, n. 3, supl. 4, p. 1-18, 2009.',
    'valv_sbc': 'TARASOUTCHI, F. et al. Atualização das Diretrizes Brasileiras de Valvopatias: abordagem das lesões anatomicamente importantes. <b>Arquivos Brasileiros de Cardiologia</b>, São Paulo, v. 115, n. 4, p. 720-775, 2020.',
    'iam_sbc': 'NICOLAU, J. C. et al. Diretrizes da Sociedade Brasileira de Cardiologia sobre o tratamento do infarto agudo do miocárdio com supradesnível do segmento ST. <b>Arquivos Brasileiros de Cardiologia</b>, São Paulo, v. 117, n. 1, p. 181-264, 2021.',
    'udmi4': 'THYGESEN, K. et al. Fourth universal definition of myocardial infarction (2018). <b>Circulation</b>, Dallas, v. 138, n. 20, p. e618-e651, 2018.',
    'chagas_cons': 'DIAS, J. C. P. et al. II Consenso Brasileiro em Doença de Chagas, 2015. <b>Epidemiologia e Serviços de Saúde</b>, Brasília, v. 25, n. esp., p. 7-86, 2016.',
    'reid1960': 'REID, L. Measurement of the bronchial mucous gland layer: a diagnostic yardstick in chronic bronchitis. <b>Thorax</b>, London, v. 15, p. 132-141, 1960.',
    'esc_tep': 'KONSTANTINIDES, S. V. et al. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism. <b>European Heart Journal</b>, Oxford, v. 41, n. 4, p. 543-603, 2020.',
    'easl_alf': 'EUROPEAN ASSOCIATION FOR THE STUDY OF THE LIVER. EASL Clinical Practical Guidelines on the management of acute (fulminant) liver failure. <b>Journal of Hepatology</b>, Amsterdam, v. 66, n. 5, p. 1047-1081, 2017.',
    'ecco_crohn': "TORRES, J. et al. ECCO guidelines on therapeutics in Crohn's disease: medical treatment. <b>Journal of Crohn's and Colitis</b>, Oxford, v. 14, n. 1, p. 4-22, 2020.",
    'wses_ami': 'BALA, M. et al. Acute mesenteric ischemia: guidelines of the World Society of Emergency Surgery. <b>World Journal of Emergency Surgery</b>, London, v. 12, art. 38, 2017.',
    'robbins_b': 'KUMAR, V.; ABBAS, A. K.; ASTER, J. C. <b>Robbins patologia básica</b>. 10. ed. Rio de Janeiro: Elsevier, 2018.',
    'robbins_c': 'KUMAR, V.; ABBAS, A. K.; ASTER, J. C. <b>Robbins &amp; Cotran patologia</b>: bases patológicas das doenças. 10. ed. Rio de Janeiro: GEN Guanabara Koogan, 2023.',
    'bogliolo': 'BRASILEIRO FILHO, G. <b>Bogliolo patologia</b>. 10. ed. Rio de Janeiro: Guanabara Koogan, 2021.',
    'has2020': 'BARROSO, W. K. S. et al. Diretrizes Brasileiras de Hipertensão Arterial – 2020. <b>Arquivos Brasileiros de Cardiologia</b>, São Paulo, v. 116, n. 3, p. 516-658, 2021.',
    'acc2017': 'WHELTON, P. K. et al. 2017 ACC/AHA/AAPA/ABC/ACPM/AGS/APhA/ASH/ASPC/NMA/PCNA guideline for the prevention, detection, evaluation, and management of high blood pressure in adults. <b>Hypertension</b>, Dallas, v. 71, n. 6, p. e13-e115, 2018.',
    'who_pulmao2004': 'TRAVIS, W. D. et al. (ed.). <b>Pathology and genetics of tumours of the lung, pleura, thymus and heart</b>. Lyon: IARC Press, 2004. (World Health Organization Classification of Tumours).',
    'who_dig2019': 'WHO CLASSIFICATION OF TUMOURS EDITORIAL BOARD. <b>Digestive system tumours</b>. 5. ed. Lyon: International Agency for Research on Cancer, 2019. (WHO Classification of Tumours, v. 1).',
    'markham': 'MARKHAM, R.; TULLOH, R. Fifteen-minute consultation: rheumatic fever. <b>Archives of Disease in Childhood: Education and Practice Edition</b>, London, v. 100, n. 4, p. 176-179, 2015. DOI: 10.1136/archdischild-2014-306545.',
    'leslie': 'LESLIE, K. O. My approach to interstitial lung disease using clinical, radiological and histopathological patterns. <b>Journal of Clinical Pathology</b>, London, v. 62, n. 5, p. 387-401, 2009. DOI: 10.1136/jcp.2008.059782.',
    'lauren': 'LAUREN, P. The two histological main types of gastric carcinoma: diffuse and so-called intestinal-type carcinoma. <b>Acta Pathologica et Microbiologica Scandinavica</b>, Copenhagen, v. 64, p. 31-49, 1965.',

    # ---- Farmacologia
    'goodman': 'BRUNTON, L. L.; HILAL-DANDAN, R.; KNOLLMANN, B. C. (org.). <b>As bases farmacológicas da terapêutica de Goodman e Gilman</b>. 13. ed. Porto Alegre: AMGH, 2019.',
    'katzung': 'KATZUNG, B. G.; VANDERAH, T. W. (org.). <b>Farmacologia básica e clínica</b>. 15. ed. Porto Alegre: AMGH, 2023.',
    'rang': 'RITTER, J. M. et al. <b>Rang &amp; Dale farmacologia</b>. 9. ed. Rio de Janeiro: GEN Guanabara Koogan, 2020.',
    'who_dor': 'WORLD HEALTH ORGANIZATION. <b>Cancer pain relief</b>. Geneva: WHO, 1986.',
    'dislip2025': 'SOCIEDADE BRASILEIRA DE CARDIOLOGIA. Diretriz Brasileira de Dislipidemias e Prevenção da Aterosclerose – 2025. <b>Arquivos Brasileiros de Cardiologia</b>, São Paulo, v. 122, n. 9, e20250640, 2025.',
    'aha_col2018': 'GRUNDY, S. M. et al. 2018 AHA/ACC/AACVPR/AAPA/ABC/ACPM/ADA/AGS/APhA/ASPC/NLA/PCNA guideline on the management of blood cholesterol. <b>Circulation</b>, Dallas, v. 139, n. 25, p. e1082-e1143, 2019.',

    # ---- Microbiologia
    'murray': 'MURRAY, P. R.; ROSENTHAL, K. S.; PFALLER, M. A. <b>Microbiologia médica</b>. 9. ed. Rio de Janeiro: GEN Guanabara Koogan, 2022.',
    'tortora': 'TORTORA, G. J.; FUNKE, B. R.; CASE, C. L. <b>Microbiologia</b>. 12. ed. Porto Alegre: Artmed, 2017.',
    'lacaz': 'LACAZ, C. S. et al. <b>Tratado de micologia médica Lacaz</b>. 9. ed. São Paulo: Sarvier, 2002.',
    'anvisa_iras2025': 'AGÊNCIA NACIONAL DE VIGILÂNCIA SANITÁRIA (Brasil). <b>Nota Técnica GVIMS/GGTES/DIRE3/ANVISA nº 03/2025</b>: critérios diagnósticos das infecções relacionadas à assistência à saúde (IRAS). Brasília, DF: Anvisa, 2025.',
    'cdc_ar2019': web('CENTERS FOR DISEASE CONTROL AND PREVENTION (Estados Unidos). <b>Antibiotic resistance threats in the United States, 2019</b>. Atlanta: CDC, 2019.', 'https://www.cdc.gov/antimicrobial-resistance/data-research/threats/'),
    'who_bppl2024': 'WORLD HEALTH ORGANIZATION. <b>WHO bacterial priority pathogens list, 2024</b>: bacterial pathogens of public health importance to guide research, development and strategies to prevent and control antimicrobial resistance. Geneva: WHO, 2024.',
    'who_fppl2022': 'WORLD HEALTH ORGANIZATION. <b>WHO fungal priority pathogens list to guide research, development and public health action</b>. Geneva: WHO, 2022.',
    'peleg': 'PELEG, A. Y.; HOGAN, D. A.; MYLONAKIS, E. Medically important bacterial-fungal interactions. <b>Nature Reviews Microbiology</b>, London, v. 8, n. 5, p. 340-349, 2010.',
    'gremiao': 'GREMIÃO, I. D. F. et al. Zoonotic epidemic of sporotrichosis: cat to human transmission. <b>PLoS Pathogens</b>, San Francisco, v. 13, n. 1, e1006077, 2017.',
    'guia_vig': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde e Ambiente. <b>Guia de vigilância em saúde</b>. 6. ed. Brasília, DF: Ministério da Saúde, 2023. 3 v.',

    # ---- Semiologia
    'porto': 'PORTO, C. C.; PORTO, A. L. <b>Semiologia médica</b>. 8. ed. Rio de Janeiro: Guanabara Koogan, 2019.',
    'bates': 'BICKLEY, L. S.; SZILAGYI, P. G. <b>Bates propedêutica médica</b>. 12. ed. Rio de Janeiro: Guanabara Koogan, 2018.',
    'iasp2020': 'RAJA, S. N. et al. The revised International Association for the Study of Pain definition of pain: concepts, challenges, and compromises. <b>Pain</b>, Amsterdam, v. 161, n. 9, p. 1976-1982, 2020.',
    'dortor2021': 'GULATI, M. et al. 2021 AHA/ACC/ASE/CHEST/SAEM/SCCT/SCMR guideline for the evaluation and diagnosis of chest pain. <b>Circulation</b>, Dallas, v. 144, n. 22, p. e368-e454, 2021.',
    'sincope_esc': 'BRIGNOLE, M. et al. 2018 ESC guidelines for the diagnosis and management of syncope. <b>European Heart Journal</b>, Oxford, v. 39, n. 21, p. 1883-1948, 2018.',
    'sincope_acc': 'SHEN, W.-K. et al. 2017 ACC/AHA/HRS guideline for the evaluation and management of patients with syncope. <b>Circulation</b>, Dallas, v. 136, n. 5, p. e60-e122, 2017.',

    # ---- Propedêutica laboratorial
    'henry': 'McPHERSON, R. A.; PINCUS, M. R. (ed.). <b>Diagnósticos clínicos e tratamento por métodos laboratoriais de Henry</b>. 21. ed. Barueri: Manole, 2012.',
    'failace': 'FAILACE, R.; FERNANDES, F. <b>Hemograma</b>: manual de interpretação. 6. ed. Porto Alegre: Artmed, 2015.',
    'kdigo_aki': 'KIDNEY DISEASE: IMPROVING GLOBAL OUTCOMES (KDIGO) ACUTE KIDNEY INJURY WORK GROUP. KDIGO clinical practice guideline for acute kidney injury. <b>Kidney International Supplements</b>, New York, v. 2, n. 1, p. 1-138, 2012.',
    'kdigo_ckd2024': 'KIDNEY DISEASE: IMPROVING GLOBAL OUTCOMES (KDIGO) CKD WORK GROUP. KDIGO 2024 clinical practice guideline for the evaluation and management of chronic kidney disease. <b>Kidney International</b>, New York, v. 105, n. 4S, p. S117-S314, 2024.',
    'ada2026': 'AMERICAN DIABETES ASSOCIATION PROFESSIONAL PRACTICE COMMITTEE. Standards of care in diabetes – 2026. <b>Diabetes Care</b>, Arlington, v. 49, supl. 1, 2026.',
    'sbd': web('SOCIEDADE BRASILEIRA DE DIABETES. <b>Diretriz da Sociedade Brasileira de Diabetes</b>. São Paulo: SBD, [2026].', 'https://diretriz.diabetes.org.br'),
    'oplustil': 'OPLUSTIL, C. P. et al. <b>Procedimentos básicos em microbiologia clínica</b>. 3. ed. São Paulo: Sarvier, 2010.',
    'sepsis': web('SURVIVING SEPSIS CAMPAIGN. <b>Surviving Sepsis Campaign guidelines</b>. Mount Prospect: Society of Critical Care Medicine, [2021].', 'https://www.sccm.org/survivingsepsiscampaign'),
    'icap': web('INTERNATIONAL CONSENSUS ON ANTINUCLEAR ANTIBODY PATTERNS (ICAP). <b>ANA patterns</b>.', 'https://www.anapatterns.org'),
    'les2019': 'ARINGER, M. et al. 2019 European League Against Rheumatism/American College of Rheumatology classification criteria for systemic lupus erythematosus. <b>Arthritis &amp; Rheumatology</b>, Hoboken, v. 71, n. 9, p. 1400-1412, 2019.',
    'ar2010': 'ALETAHA, D. et al. 2010 rheumatoid arthritis classification criteria: an American College of Rheumatology/European League Against Rheumatism collaborative initiative. <b>Arthritis &amp; Rheumatism</b>, Hoboken, v. 62, n. 9, p. 2569-2581, 2010.',
    'sjogren2016': 'SHIBOSKI, C. H. et al. 2016 American College of Rheumatology/European League Against Rheumatism classification criteria for primary Sjögren\'s syndrome. <b>Arthritis &amp; Rheumatology</b>, Hoboken, v. 69, n. 1, p. 35-45, 2017.',
    'saf2023': 'BARBHAIYA, M. et al. The 2023 ACR/EULAR antiphospholipid syndrome classification criteria. <b>Arthritis &amp; Rheumatology</b>, Hoboken, v. 75, n. 10, p. 1687-1702, 2023.',
    'dengue2024': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde e Ambiente. <b>Dengue</b>: diagnóstico e manejo clínico: adulto e criança. 6. ed. Brasília, DF: Ministério da Saúde, 2024.',
    'chik2017': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde. <b>Chikungunya</b>: manejo clínico. Brasília, DF: Ministério da Saúde, 2017.',
    'zika_ms': web('BRASIL. Ministério da Saúde. <b>Zika vírus</b>. Brasília, DF: Ministério da Saúde.', 'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/z/zika-virus'),
    'idsa_covid': web('INFECTIOUS DISEASES SOCIETY OF AMERICA. <b>IDSA guidelines on the diagnosis of COVID-19</b>. Arlington: IDSA.', 'https://www.idsociety.org/practice-guideline/covid-19-guideline-diagnostics/'),
    'hiv_manual': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde. <b>Manual técnico para o diagnóstico da infecção pelo HIV em adultos e crianças</b>. 4. ed. Brasília, DF: Ministério da Saúde, 2018.',
    'pcdt_ist2022': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde. <b>Protocolo clínico e diretrizes terapêuticas para atenção integral às pessoas com infecções sexualmente transmissíveis (IST)</b>. Brasília, DF: Ministério da Saúde, 2022.',
    'cdc_sti2021': 'WORKOWSKI, K. A. et al. Sexually transmitted infections treatment guidelines, 2021. <b>MMWR Recommendations and Reports</b>, Atlanta, v. 70, n. 4, p. 1-187, 2021.',
    'aids_ms': web('BRASIL. Ministério da Saúde. Departamento de HIV, Aids, Tuberculose, Hepatites Virais e Infecções Sexualmente Transmissíveis. <b>Publicações: manuais e protocolos clínicos (PCDT)</b>. Brasília, DF: Ministério da Saúde.', 'https://www.gov.br/aids/pt-br'),

    # ---- Propedêutica de imagem
    'herring': 'HERRING, W. <b>Learning radiology</b>: recognizing the basics. 4. ed. Philadelphia: Elsevier, 2020.',
    'fleischner_gl': 'HANSELL, D. M. et al. Fleischner Society: glossary of terms for thoracic imaging. <b>Radiology</b>, Oak Brook, v. 246, n. 3, p. 697-722, 2008.',
    'fleischner_nod': 'MacMAHON, H. et al. Guidelines for management of incidental pulmonary nodules detected on CT images: from the Fleischner Society 2017. <b>Radiology</b>, Oak Brook, v. 284, n. 1, p. 228-243, 2017.',
    'light': 'LIGHT, R. W. et al. Pleural effusions: the diagnostic separation of transudates and exudates. <b>Annals of Internal Medicine</b>, Philadelphia, v. 77, n. 4, p. 507-513, 1972.',
    'atlanta2012': 'BANKS, P. A. et al. Classification of acute pancreatitis – 2012: revision of the Atlanta classification and definitions by international consensus. <b>Gut</b>, London, v. 62, n. 1, p. 102-111, 2013.',
    'bosniak2019': 'SILVERMAN, S. G. et al. Bosniak classification of cystic renal masses, version 2019: an update proposal and needs assessment. <b>Radiology</b>, Oak Brook, v. 292, n. 2, p. 475-488, 2019.',
    'acr_ac': web('AMERICAN COLLEGE OF RADIOLOGY. <b>ACR Appropriateness Criteria</b>. Reston: ACR.', 'https://www.acr.org/Clinical-Resources/ACR-Appropriateness-Criteria'),
    'radiopaedia': web('RADIOPAEDIA. <b>Radiopaedia.org</b>: the wiki-based collaborative radiology resource.', 'https://radiopaedia.org'),
    'wikimedia_img': web('WIKIMEDIA COMMONS. <b>Banco de mídia livre</b>. Imagens com autor e licença indicados na legenda de cada figura.', 'https://commons.wikimedia.org'),

    # ---- Medicina preventiva
    'rouquayrol': 'ROUQUAYROL, M. Z.; GURGEL, M. (org.). <b>Rouquayrol</b>: epidemiologia &amp; saúde. 8. ed. Rio de Janeiro: MedBook, 2018.',
    'almeida': 'ALMEIDA FILHO, N.; BARRETO, M. L. <b>Epidemiologia &amp; saúde</b>: fundamentos, métodos, aplicações. Rio de Janeiro: Guanabara Koogan, 2011.',
    'leavell': 'LEAVELL, H. R.; CLARK, E. G. <b>Medicina preventiva</b>. São Paulo: McGraw-Hill do Brasil, 1976.',
    'ottawa': 'WORLD HEALTH ORGANIZATION. <b>Ottawa charter for health promotion</b>. Ottawa: WHO, 1986.',
    'rose': 'ROSE, G. Sick individuals and sick populations. <b>International Journal of Epidemiology</b>, Oxford, v. 14, n. 1, p. 32-38, 1985.',
    'pnps': 'BRASIL. Ministério da Saúde. <b>Política Nacional de Promoção da Saúde</b>: PNPS: anexo I da Portaria de Consolidação nº 2, de 28 de setembro de 2017. Brasília, DF: Ministério da Saúde, 2018.',
    'lalonde': 'LALONDE, M. <b>A new perspective on the health of Canadians</b>: a working document. Ottawa: Government of Canada, 1974.',
    'dahlgren': 'DAHLGREN, G.; WHITEHEAD, M. <b>Policies and strategies to promote social equity in health</b>. Stockholm: Institute for Futures Studies, 1991.',
    'buss': 'BUSS, P. M.; PELLEGRINI FILHO, A. A saúde e seus determinantes sociais. <b>Physis</b>: Revista de Saúde Coletiva, Rio de Janeiro, v. 17, n. 1, p. 77-93, 2007.',
    'lei8080': 'BRASIL. Lei nº 8.080, de 19 de setembro de 1990. Dispõe sobre as condições para a promoção, proteção e recuperação da saúde, a organização e o funcionamento dos serviços correspondentes e dá outras providências. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 20 set. 1990.',
    'p3252': 'BRASIL. Ministério da Saúde. <b>Portaria nº 3.252, de 22 de dezembro de 2009</b>. Aprova as diretrizes para execução e financiamento das ações de Vigilância em Saúde. Brasília, DF: Ministério da Saúde, 2009.',
    'p1378': 'BRASIL. Ministério da Saúde. <b>Portaria nº 1.378, de 9 de julho de 2013</b>. Regulamenta as responsabilidades e define diretrizes para execução e financiamento das ações de Vigilância em Saúde. Brasília, DF: Ministério da Saúde, 2013.',
    'p204': 'BRASIL. Ministério da Saúde. <b>Portaria nº 204, de 17 de fevereiro de 2016</b>. Define a Lista Nacional de Notificação Compulsória de doenças, agravos e eventos de saúde pública. Brasília, DF: Ministério da Saúde, 2016.',
    'pc4': 'BRASIL. Ministério da Saúde. <b>Portaria de Consolidação nº 4, de 28 de setembro de 2017</b>. Consolidação das normas sobre os sistemas e os subsistemas do Sistema Único de Saúde. Brasília, DF: Ministério da Saúde, 2017.',
    'p10175': web('BRASIL. Ministério da Saúde. <b>Portaria GM/MS nº 10.175, de 23 de janeiro de 2026</b>. Lista Nacional de Notificação Compulsória de doenças, agravos e eventos de saúde pública. <b>Diário Oficial da União</b>, Brasília, DF, 2026.', 'https://www.in.gov.br/en/web/dou/-/portaria-gm/ms-n-10.175-de-23-de-janeiro-de-2026-683062951'),
    'ripsa': 'REDE INTERAGENCIAL DE INFORMAÇÕES PARA A SAÚDE. <b>Indicadores básicos para a saúde no Brasil</b>: conceitos e aplicações. 2. ed. Brasília, DF: Organização Pan-Americana da Saúde, 2008.',
    'manual_do': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde. <b>Declaração de óbito</b>: manual de instruções para preenchimento. Brasília, DF: Ministério da Saúde, 2022.',
    'vigitel': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde e Ambiente. <b>Vigitel Brasil 2023</b>: vigilância de fatores de risco e proteção para doenças crônicas por inquérito telefônico. Brasília, DF: Ministério da Saúde, 2023.',
    'dant': web('BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde. <b>Plano de ações estratégicas para o enfrentamento das doenças crônicas e agravos não transmissíveis no Brasil 2021-2030</b>. Brasília, DF: Ministério da Saúde, 2021.', 'https://www.gov.br/saude/pt-br/composicao/svsa/vigilancia-de-doencas-cronicas-nao-transmissiveis/plano-de-acoes-estrategicas'),
    'calend': web('BRASIL. Ministério da Saúde. Programa Nacional de Imunizações. <b>Calendário técnico nacional de vacinação</b>. Brasília, DF: Ministério da Saúde.', 'https://www.gov.br/saude/pt-br/composicao/svsa/pni/calendario-tecnico'),
    'nt23_2025': web('BRASIL. Ministério da Saúde. <b>Nota Técnica nº 23/2025-CGICI/DPNI/SVSA/MS</b>. Brasília, DF: Ministério da Saúde, 2025.', 'https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/notas-tecnicas/2025/nota-tecnica-no-23-2025-cgici-dpni-svsa-ms'),
    'nt345_2025': web('BRASIL. Ministério da Saúde. <b>Nota Técnica Conjunta nº 345/2025-CGVDI/DPNI/SVSA/MS</b>: bloqueio e intensificação da vacinação contra o sarampo. Brasília, DF: Ministério da Saúde, 2025.', 'https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/notas-tecnicas/2025/nota-tecnica-conjunta-no-345-2025-cgvdi-dpni-svsa-ms.pdf'),
    'manual_vac': 'BRASIL. Ministério da Saúde. Secretaria de Vigilância em Saúde. <b>Manual de normas e procedimentos para vacinação</b>. Brasília, DF: Ministério da Saúde, 2014.',
    'inca_est': 'INSTITUTO NACIONAL DE CÂNCER (Brasil). <b>Estimativa 2023</b>: incidência de câncer no Brasil. Rio de Janeiro: INCA, 2022.',
    'inca_colo': 'INSTITUTO NACIONAL DE CÂNCER JOSÉ ALENCAR GOMES DA SILVA (Brasil). <b>Diretrizes brasileiras para o rastreamento do câncer do colo do útero</b>. 2. ed. Rio de Janeiro: INCA, 2016.',
    'inca_colo_web': web('INSTITUTO NACIONAL DE CÂNCER (Brasil). <b>Detecção precoce do câncer do colo do útero</b>. Rio de Janeiro: INCA.', 'https://www.gov.br/inca/pt-br/assuntos/gestor-e-profissional-de-saude/controle-do-cancer-do-colo-do-utero/acoes/deteccao-precoce'),
    'inca_mama': 'INSTITUTO NACIONAL DE CÂNCER JOSÉ ALENCAR GOMES DA SILVA (Brasil). <b>Diretrizes para a detecção precoce do câncer de mama no Brasil</b>. Rio de Janeiro: INCA, 2015.',
    'inca_mama2025': web('INSTITUTO NACIONAL DE CÂNCER (Brasil). <b>Ministério da Saúde padroniza informações para acesso ao exame de mamografia no SUS</b>. Rio de Janeiro: INCA, 2025.', 'https://www.gov.br/inca/pt-br/assuntos/noticias/2025/ministerio-da-saude-padroniza-informacoes-para-acesso-ao-exame-de-mamografia-no-sus'),
    'inca_prostata': web('INSTITUTO NACIONAL DE CÂNCER (Brasil). <b>Câncer de próstata</b>: versão para profissionais de saúde. Rio de Janeiro: INCA.', 'https://www.gov.br/inca/pt-br/assuntos/cancer/tipos/prostata/versao-para-profissionais-de-saude'),
    'who_violencia': 'KRUG, E. G. et al. (ed.). <b>World report on violence and health</b>. Geneva: World Health Organization, 2002.',
    'inspire': 'WORLD HEALTH ORGANIZATION. <b>INSPIRE</b>: seven strategies for ending violence against children. Geneva: WHO, 2016.',
    'lei10741': 'BRASIL. Lei nº 10.741, de 1º de outubro de 2003. Dispõe sobre o Estatuto da Pessoa Idosa e dá outras providências. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 3 out. 2003.',
    'lei13931': 'BRASIL. Lei nº 13.931, de 10 de dezembro de 2019. Altera a Lei nº 10.778, de 24 de novembro de 2003, para dispor sobre a notificação compulsória dos casos de suspeita de violência contra a mulher. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 11 dez. 2019.',
    'guia_mulher': web('BRASIL. Ministério da Saúde. <b>Guia prático de cuidado à mulher em situação de violência</b>. Brasília, DF: Ministério da Saúde, 2025.', 'https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/guias-e-manuais/2025/guia-pratico-de-cuidado-a-mulher-em-situacao-de-violencia.pdf'),
    'atlas_viol': 'CERQUEIRA, D.; BUENO, S. (coord.). <b>Atlas da violência 2024</b>. Brasília, DF: Ipea; FBSP, 2024.',
    'who_alcool': 'WORLD HEALTH ORGANIZATION. <b>Global status report on alcohol and health and treatment of substance use disorders</b>. Geneva: WHO, 2024.',
    'who_tabaco': 'WORLD HEALTH ORGANIZATION. <b>WHO report on the global tobacco epidemic, 2023</b>: protect people from tobacco smoke. Geneva: WHO, 2023.',
    'lei11705': 'BRASIL. Lei nº 11.705, de 19 de junho de 2008. Altera a Lei nº 9.503, de 23 de setembro de 1997, que institui o Código de Trânsito Brasileiro [...]. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 20 jun. 2008.',
    'lei12760': 'BRASIL. Lei nº 12.760, de 20 de dezembro de 2012. Altera a Lei nº 9.503, de 23 de setembro de 1997, que institui o Código de Trânsito Brasileiro. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 21 dez. 2012.',
    'lei12546': 'BRASIL. Lei nº 12.546, de 14 de dezembro de 2011. [...] Altera a Lei nº 9.294, de 15 de julho de 1996, que dispõe sobre as restrições ao uso e à propaganda de produtos fumígeros [...]. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 15 dez. 2011.',
    'lei13106': 'BRASIL. Lei nº 13.106, de 17 de março de 2015. Altera a Lei nº 8.069, de 13 de julho de 1990 – Estatuto da Criança e do Adolescente, para tornar crime vender, fornecer, servir, ministrar ou entregar bebida alcoólica a criança ou a adolescente [...]. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 18 mar. 2015.',
    'lei13546': 'BRASIL. Lei nº 13.546, de 19 de dezembro de 2017. Altera dispositivos da Lei nº 9.503, de 23 de setembro de 1997 (Código de Trânsito Brasileiro), para dispor sobre crimes cometidos na direção de veículos automotores. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 20 dez. 2017.',
    'p2472': 'BRASIL. Ministério da Saúde. <b>Portaria nº 2.472, de 31 de agosto de 2010</b>. Define as terminologias adotadas em legislação nacional e a relação de doenças, agravos e eventos em saúde pública de notificação compulsória. Brasília, DF: Ministério da Saúde, 2010.',
    'peconhentos_manual': 'BRASIL. Fundação Nacional de Saúde. <b>Manual de diagnóstico e tratamento de acidentes por animais peçonhentos</b>. 2. ed. Brasília, DF: Funasa, 2001.',
    'peconhentos_web': web('BRASIL. Ministério da Saúde. <b>Animais peçonhentos</b>: publicações e protocolos. Brasília, DF: Ministério da Saúde.', 'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/animais-peconhentos/publicacoes/publicacoes'),

    # ---- Humanização
    'pnh_base': web('BRASIL. Ministério da Saúde. Secretaria-Executiva. Núcleo Técnico da Política Nacional de Humanização. <b>HumanizaSUS</b>: documento base para gestores e trabalhadores do SUS. 4. ed. Brasília, DF: Ministério da Saúde, 2008.', 'https://bvsms.saude.gov.br/bvs/publicacoes/humanizasus_gestores_trabalhadores_sus_4ed.pdf'),
    'pnh2013': 'BRASIL. Ministério da Saúde. Secretaria de Atenção à Saúde. <b>Política Nacional de Humanização – PNH</b>. Brasília, DF: Ministério da Saúde, 2013.',
    'mattos': 'MATTOS, R. A. Os sentidos da integralidade: algumas reflexões acerca de valores que merecem ser defendidos. In: PINHEIRO, R.; MATTOS, R. A. (org.). <b>Os sentidos da integralidade na atenção e no cuidado à saúde</b>. Rio de Janeiro: IMS/UERJ; Abrasco, 2001. p. 39-64.',
    'merhy': 'MERHY, E. E. <b>Saúde</b>: a cartografia do trabalho vivo. São Paulo: Hucitec, 2002.',
    'pnsipn': 'BRASIL. Ministério da Saúde. <b>Política Nacional de Saúde Integral da População Negra</b>: uma política do SUS. Brasília, DF: Ministério da Saúde, 2010.',
    'pnaisc': 'BRASIL. Ministério da Saúde. <b>Portaria nº 1.130, de 5 de agosto de 2015</b>. Institui a Política Nacional de Atenção Integral à Saúde da Criança (PNAISC) no âmbito do Sistema Único de Saúde (SUS). Brasília, DF: Ministério da Saúde, 2015.',
    'pnspi': 'BRASIL. Ministério da Saúde. <b>Portaria nº 2.528, de 19 de outubro de 2006</b>. Aprova a Política Nacional de Saúde da Pessoa Idosa. Brasília, DF: Ministério da Saúde, 2006.',
    'calgary': 'KURTZ, S.; SILVERMAN, J.; DRAPER, J. <b>Teaching and learning communication skills in medicine</b>. 2. ed. Oxford: Radcliffe, 2005.',
    'visita_aberta': 'BRASIL. Ministério da Saúde. Secretaria de Atenção à Saúde. Núcleo Técnico da Política Nacional de Humanização. <b>Visita aberta e direito a acompanhante</b>. 2. ed. Brasília, DF: Ministério da Saúde, 2007. (Série B. Textos Básicos de Saúde).',
    'eca': 'BRASIL. Lei nº 8.069, de 13 de julho de 1990. Dispõe sobre o Estatuto da Criança e do Adolescente e dá outras providências. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 16 jul. 1990.',
    'who_ipe': 'WORLD HEALTH ORGANIZATION. <b>Framework for action on interprofessional education and collaborative practice</b>. Geneva: WHO, 2010.',
    'rosenberg': 'ROSENBERG, M. B. <b>Comunicação não-violenta</b>: técnicas para aprimorar relacionamentos pessoais e profissionais. São Paulo: Ágora, 2006.',
    'pncp2024': web('BRASIL. Ministério da Saúde. <b>Portaria GM/MS nº 3.681, de 7 de maio de 2024</b>. Institui a Política Nacional de Cuidados Paliativos (PNCP) no âmbito do Sistema Único de Saúde. Brasília, DF: Ministério da Saúde, 2024.', 'https://bvs.saude.gov.br/bvs/saudelegis/gm/2024/prt3681_14_06_2024_rep.html'),
    'ancp': 'ACADEMIA NACIONAL DE CUIDADOS PALIATIVOS. <b>Manual de cuidados paliativos ANCP</b>. 2. ed. São Paulo: ANCP, 2012.',
    'who_paliativo': 'WORLD HEALTH ORGANIZATION. <b>National cancer control programmes</b>: policies and managerial guidelines. 2. ed. Geneva: WHO, 2002.',
    'cfm1805': 'CONSELHO FEDERAL DE MEDICINA (Brasil). <b>Resolução CFM nº 1.805/2006</b>. Na fase terminal de enfermidades graves e incuráveis, é permitido ao médico limitar ou suspender procedimentos e tratamentos que prolonguem a vida do doente [...]. Brasília, DF: CFM, 2006.',
    'cem': 'CONSELHO FEDERAL DE MEDICINA (Brasil). <b>Código de ética médica</b>: Resolução CFM nº 2.217, de 27 de setembro de 2018, modificada pelas Resoluções CFM nº 2.222/2018 e 2.226/2019. Brasília, DF: CFM, 2019.',
    'spikes': 'BAILE, W. F. et al. SPIKES – a six-step protocol for delivering bad news: application to the patient with cancer. <b>The Oncologist</b>, Durham, v. 5, n. 4, p. 302-311, 2000.',

    # ---- Língua Portuguesa II (documentos médicos)
    'cfm1638': 'CONSELHO FEDERAL DE MEDICINA (Brasil). <b>Resolução CFM nº 1.638/2002</b>. Define prontuário médico e torna obrigatória a criação da Comissão de Revisão de Prontuários nas instituições de saúde. Brasília, DF: CFM, 2002.',
    'cfm2056': 'CONSELHO FEDERAL DE MEDICINA (Brasil). <b>Resolução CFM nº 2.056/2013</b>. Disciplina os departamentos de fiscalização nos Conselhos Regionais de Medicina, estabelece critérios para a autorização de funcionamento dos serviços médicos e o roteiro de anamnese [...]. Brasília, DF: CFM, 2013.',
    'cfm2235': 'CONSELHO FEDERAL DE MEDICINA (Brasil). <b>Resolução CFM nº 2.235/2019</b>. Brasília, DF: CFM, 2019.',
    'cfm2381': 'CONSELHO FEDERAL DE MEDICINA (Brasil). <b>Resolução CFM nº 2.381/2024</b>. Normatiza a emissão de documentos médicos e dá outras providências. Brasília, DF: CFM, 2024.',
    'lei13787': 'BRASIL. Lei nº 13.787, de 27 de dezembro de 2018. Dispõe sobre a digitalização e a utilização de sistemas informatizados para a guarda, o armazenamento e o manuseio de prontuário de paciente. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 28 dez. 2018.',
    'lei3268': 'BRASIL. Lei nº 3.268, de 30 de setembro de 1957. Dispõe sobre os Conselhos de Medicina, e dá outras providências. <b>Diário Oficial da União</b>, Rio de Janeiro, 1 out. 1957.',
    'lei5991': 'BRASIL. Lei nº 5.991, de 17 de dezembro de 1973. Dispõe sobre o controle sanitário do comércio de drogas, medicamentos, insumos farmacêuticos e correlatos, e dá outras providências. <b>Diário Oficial da União</b>: seção 1, Brasília, DF, 19 dez. 1973.',
    'p701': 'BRASIL. Ministério da Saúde. <b>Portaria nº 701/2022</b>. Institui o Modelo de Informação Sumário de Alta. Brasília, DF: Ministério da Saúde, 2022.',
    'who_prescr': 'DE VRIES, T. P. G. M. et al. <b>Guide to good prescribing</b>: a practical manual. Geneva: World Health Organization, 1994.',

    # ---- Técnicas operatórias
    'goffi': 'GOFFI, F. S. (ed.). <b>Técnica cirúrgica</b>: bases anatômicas, fisiopatológicas e técnicas da cirurgia. 4. ed. São Paulo: Atheneu, 2007.',
    'sabiston': 'TOWNSEND, C. M. et al. <b>Sabiston tratado de cirurgia</b>: a base biológica da prática cirúrgica moderna. 20. ed. Rio de Janeiro: Elsevier, 2019.',
    'who_cirurgia': web('WORLD HEALTH ORGANIZATION. <b>WHO guidelines for safe surgery 2009</b>: safe surgery saves lives. Geneva: WHO, 2009.', 'https://www.who.int/publications/i/item/9789241598552'),
    'oms_desafio': 'ORGANIZAÇÃO MUNDIAL DA SAÚDE. <b>Segundo desafio global para a segurança do paciente</b>: cirurgias seguras salvam vidas: orientações para cirurgia segura da OMS. Rio de Janeiro: Organização Pan-Americana da Saúde; Ministério da Saúde; Agência Nacional de Vigilância Sanitária, 2009.',
    'who_checklist': web('WORLD HEALTH ORGANIZATION. <b>Surgical safety checklist</b>. Geneva: WHO, 2009.', 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery/tool-and-resources'),
    'anvisa_maos': 'AGÊNCIA NACIONAL DE VIGILÂNCIA SANITÁRIA (Brasil). <b>Segurança do paciente em serviços de saúde</b>: higienização das mãos. Brasília, DF: Anvisa, 2009.',
    'anvisa_iras2017': 'AGÊNCIA NACIONAL DE VIGILÂNCIA SANITÁRIA (Brasil). <b>Critérios diagnósticos de infecção relacionada à assistência à saúde</b>. 2. ed. Brasília, DF: Anvisa, 2017. (Série Segurança do Paciente e Qualidade em Serviços de Saúde).',
    'asa': web('AMERICAN SOCIETY OF ANESTHESIOLOGISTS. <b>Statement on ASA physical status classification system</b>. Schaumburg: ASA, 2020.', 'https://www.asahq.org/standards-and-practice-resources/statement-on-asa-physical-status-classification-system'),
    'preop_sbc': 'GUALANDRO, D. M. et al. 3ª Diretriz de Avaliação Cardiovascular Perioperatória da Sociedade Brasileira de Cardiologia. <b>Arquivos Brasileiros de Cardiologia</b>, São Paulo, v. 109, n. 3, supl. 1, p. 1-104, 2017.',
    'la_esof': 'LUNDELL, L. R. et al. Endoscopic assessment of oesophagitis: clinical and functional correlates and further validation of the Los Angeles classification. <b>Gut</b>, London, v. 45, n. 2, p. 172-180, 1999.',
    'couinaud': 'COUINAUD, C. <b>Le foie</b>: études anatomiques et chirurgicales. Paris: Masson, 1957.',
    'tokyo2018': 'YOKOE, M. et al. Tokyo Guidelines 2018: diagnostic criteria and severity grading of acute cholecystitis (with videos). <b>Journal of Hepato-Biliary-Pancreatic Sciences</b>, Tokyo, v. 25, n. 1, p. 41-54, 2018.',
    'sages': web('SOCIETY OF AMERICAN GASTROINTESTINAL AND ENDOSCOPIC SURGEONS. <b>SAGES safe cholecystectomy program</b>. Los Angeles: SAGES.', 'https://www.sages.org/safe-cholecystectomy-program/'),
    'cameron': 'CAMERON, J. L.; CAMERON, A. M. (ed.). <b>Current surgical therapy</b>. 12. ed. Philadelphia: Elsevier, 2017.',
    'herniasurge': 'HERNIASURGE GROUP. International guidelines for groin hernia management. <b>Hernia</b>, Paris, v. 22, n. 1, p. 1-165, 2018.',
    'bristow': 'BRISTOW, R. E.; CHI, D. S. (ed.). <b>Radical and reconstructive gynecologic surgery</b>. New York: McGraw-Hill, 2011.',
    'endo_caso': web('ENDOSCOPIA TERAPÊUTICA. <b>Caso clínico</b>: ressecção endoscópica de parede total.', 'https://endoscopiaterapeutica.net/pt/casosclinicos/caso-clinico-resseccao-endoscopica-de-parede-total/'),
}

# ---------------------------------------------------------------- aulas por master
PATO_BASE = ['robbins_b', 'bogliolo']
FARMA = ['goodman', 'katzung', 'rang']
MICRO = ['murray', 'tortora']
SEMIO = ['porto', 'bates']
LAB = ['henry']
IMG = ['herring', 'radiopaedia', 'wikimedia_img']
PREV = ['rouquayrol', 'almeida']
HUMA = ['pnh_base', 'pnh2013']
TO = ['goffi', 'sabiston']

AULAS = {
    'pato': [  # + fontes das imagens lidas de aulas/<id>.html
        ('aula1', 'Cardio 1 · Ateroma e HAS', PATO_BASE + ['has2020', 'acc2017']),
        ('aula2', 'Cardio 2 · Cardiopatia isquêmica', PATO_BASE + ['iam_sbc', 'udmi4']),
        ('aula3', 'Cardio 3 · IC e Chagas', PATO_BASE + ['chagas_cons']),
        ('aula4', 'Cardio 4 · Valvopatias', PATO_BASE + ['markham', 'fr_sbc', 'valv_sbc']),
        ('aula5', 'Resp 1 · Distúrbios circulatórios pulmonares', PATO_BASE + ['leslie', 'esc_tep']),
        ('aula6', 'Resp 2 · Doenças pulmonares obstrutivas', PATO_BASE + ['reid1960']),
        ('aula7', 'Resp 3 · Doenças infecciosas do pulmão', PATO_BASE),
        ('aula8', 'Resp 4 · Neoplasias de pulmão e laringe', PATO_BASE + ['who_pulmao2004']),
        ('tgi1', 'TGI 1 · Patologia esofágica', PATO_BASE),
        ('tgi2', 'TGI 2 · Patologia gástrica', PATO_BASE + ['who_dig2019', 'lauren', 'inca_est']),
        ('tgi3', 'TGI 3 · Patologia intestinal I', PATO_BASE + ['wses_ami']),
        ('tgi4', 'TGI 4 · Patologia intestinal II', PATO_BASE + ['who_dig2019', 'ecco_crohn']),
        ('tgi5', 'TGI 5 · Patologia hepática I', PATO_BASE),
        ('tgi6', 'TGI 6 · Patologia hepática II', PATO_BASE + ['easl_alf']),
        ('tgi7', 'TGI 7 · Patologia hepática III', PATO_BASE + ['who_dig2019']),
    ],
    'farmaco': [
        ('k', 'Aulas 1–2 · Farmacocinética', FARMA),
        ('m', 'Aulas 3–4 · Farmacodinâmica', FARMA),
        ('n', 'Aula 5 · Sistema nervoso simpático', FARMA),
        ('p', 'Aula 6 · Sistema nervoso parassimpático', FARMA),
        ('r', 'Aula 7 · Sistema respiratório', FARMA),
        ('s', 'Aula 8 · Sistema digestório', FARMA),
        ('v', 'Aula 9 · Sistema vascular', FARMA),
        ('d', 'Aula 10 · Dor, analgésicos e AINEs', FARMA + ['who_dor']),
        ('u', 'Aula 11 · Diuréticos', FARMA),
        ('g', 'Aula 12 · Dislipidemia', FARMA + ['dislip2025', 'aha_col2018']),
        ('l', 'Aula especial · Laboratório', FARMA),
    ],
    'micro': [
        ('a1', 'Aula 1 · Morfofisiologia dos microrganismos', MICRO),
        ('a2', 'Aula 2 · IRAS e antimicrobianos', MICRO + ['anvisa_iras2025', 'cdc_ar2019', 'who_bppl2024']),
        ('a3', 'Aula 3 · Estafilococos', MICRO),
        ('a4', 'Aula 4 · Streptococcus e Enterococcus', MICRO),
        ('a5', 'Aula 5 · Enterobacterales', MICRO + ['who_bppl2024']),
        ('a6', 'Aula 6 · BGNNF', MICRO + ['who_bppl2024']),
        ('a7', 'Aula 7 · Micologia geral e oportunistas', MICRO + ['lacaz', 'who_fppl2022', 'peleg']),
        ('a8', 'Aula 8 · Micoses subcutâneas', MICRO + ['lacaz', 'gremiao', 'guia_vig']),
        ('a9', 'Aula 9 · Micoses sistêmicas e criptococose', MICRO + ['lacaz', 'who_fppl2022']),
        ('vir', 'Virologia das somativas', MICRO + ['guia_vig']),
    ],
    'semio': [
        ('a1', 'Aula 1 · Anamnese I', SEMIO),
        ('a2', 'Aula 2 · Anamnese II', SEMIO),
        ('a3', 'Aula 3 · Exame físico geral', SEMIO),
        ('a4', 'Aula 4 · Semiologia da dor', SEMIO + ['iasp2020']),
        ('a5', 'Aula 5 · Exame cardiovascular I', SEMIO),
        ('a6', 'Aula 6 · Bulhas: desdobramentos, B3 e B4', SEMIO),
        ('a7', 'Aula 7 · Sopros e pericárdio', SEMIO),
        ('a8', 'Aula 8 · Ritmos, pulsos e pressão arterial', SEMIO + ['has2020']),
        ('a9', 'Aula 9 · Dor torácica', SEMIO + ['dortor2021']),
        ('a10', 'Aula 10 · Síncope', SEMIO + ['sincope_esc', 'sincope_acc']),
        ('a11', 'Aula 11 · Semiologia respiratória I', SEMIO),
        ('a12', 'Aula 12 · Semiologia respiratória II', SEMIO),
    ],
    'lab': [
        ('a01', 'Aula 1 · Fundamentos e raciocínio clínico', LAB),
        ('a02', 'Aula 2 · Acurácia e pré-analítica', LAB),
        ('a03', 'Aula 3 · Hemograma e estudo das anemias', LAB + ['failace']),
        ('a04', 'Aula 4 · Eritrograma e megaloblástica', LAB + ['failace']),
        ('a05', 'Aula 5 · Ferro, microcitose e leucograma', LAB + ['failace']),
        ('a06', 'Aula 6 · Avaliação renal e urinálise (EAS)', LAB + ['kdigo_aki', 'kdigo_ckd2024']),
        ('a07', 'Aula 7 · Dislipidemias', LAB + ['dislip2025']),
        ('a08', 'Aula 8 · Função hepática e hepatites', LAB + ['aids_ms']),
        ('a09', 'Aula 9 · Análise microbiológica', LAB + ['oplustil', 'sepsis']),
        ('a10', 'Aula 10 · Hiperglicemias e CAD', LAB + ['ada2026', 'sbd']),
        ('a11', 'Aula 11 · Marcadores inflamatórios', LAB + ['sepsis']),
        ('a12', 'Aula 12 · Autoimunidade', LAB + ['icap', 'les2019', 'ar2010', 'sjogren2016', 'saf2023']),
        ('a13', 'Aula 13 · COVID-19 e arboviroses', LAB + ['dengue2024', 'chik2017', 'zika_ms', 'idsa_covid']),
        ('a14', 'Aula 14 · HIV e outras ISTs', LAB + ['hiv_manual', 'pcdt_ist2022', 'cdc_sti2021', 'aids_ms']),
    ],
    'img': [
        ('a01', 'Aula 1 · Princípios do raio X', IMG),
        ('a02', 'Aula 2 · TC, RM e ultrassonografia', IMG),
        ('a03', 'Aula 3 · RX de tórax: técnica e leitura', IMG + ['fleischner_gl']),
        ('a04', 'Aula 4 · RX de tórax: padrões I', IMG + ['fleischner_gl']),
        ('a05', 'Aula 5 · RX de tórax: padrões II', IMG + ['fleischner_gl', 'light']),
        ('a06', 'Aula 6 · TC de tórax I', IMG + ['fleischner_gl', 'fleischner_nod']),
        ('a07', 'Aula 7 · TC de tórax II: padrões', IMG + ['fleischner_gl']),
        ('a08', 'Aulas 8–9 · Radiografia osteoarticular', IMG),
        ('a10', 'Aula 10 · Pâncreas', IMG + ['atlanta2012']),
        ('a11', 'Aula 11 · Fígado e vias biliares', IMG + ['tokyo2018']),
        ('a12', 'Aula 12 · Rins e vias urinárias', IMG + ['bosniak2019']),
        ('a13', 'Aula 13 · Abdome agudo', IMG + ['acr_ac']),
        ('a14', 'Aula 14 · TGI contrastado e endoscopia', IMG),
    ],
    'prev': [
        ('a01', 'Aula 1 · Promoção e prevenção', PREV + ['leavell', 'ottawa', 'pnps', 'rose']),
        ('a02', 'Aula 2 · Modelos e determinantes sociais', PREV + ['lalonde', 'dahlgren', 'buss', 'leavell']),
        ('a03', 'Aula 3 · Vigilância em saúde e notificação', PREV + ['lei8080', 'p3252', 'p1378', 'p204', 'pc4', 'p10175', 'guia_vig']),
        ('a04', 'Aula 4 · Informação e indicadores', PREV + ['ripsa', 'manual_do', 'vigitel']),
        ('a05', 'Aula 5 · Doenças crônicas (DCNT)', PREV + ['dant', 'vigitel', 'has2020', 'rose']),
        ('a06', 'Aula 6 · Transmissíveis e imunização', PREV + ['guia_vig', 'manual_vac', 'calend', 'nt23_2025', 'nt345_2025']),
        ('a07', 'Aula 7 · Neoplasias e prevenção', PREV + ['inca_est', 'inca_colo', 'inca_colo_web', 'inca_mama', 'inca_mama2025', 'inca_prostata']),
        ('a08', 'Aula 8 · Violência e saúde', PREV + ['who_violencia', 'inspire', 'lei10741', 'lei13931', 'guia_mulher', 'atlas_viol']),
        ('a09', 'Aula 9 · Álcool e tabagismo', PREV + ['who_alcool', 'who_tabaco', 'vigitel', 'lei11705', 'lei12760', 'lei13546', 'lei12546', 'lei13106']),
        ('a10', 'Aula 10 · Animais peçonhentos', PREV + ['peconhentos_manual', 'peconhentos_web', 'p2472', 'p204', 'guia_vig']),
    ],
    'huma': [
        ('a02', 'Aula 2 · Humanização e integralidade', HUMA + ['mattos', 'merhy']),
        ('a03', 'Aula 3 · PNH e políticas', HUMA + ['lei8080', 'pnsipn', 'pnaisc', 'pnspi']),
        ('a04', 'Aula 4 · Comunicação', HUMA + ['calgary']),
        ('a05', 'Aula 5 · Paciente, acompanhante e família', HUMA + ['visita_aberta', 'eca', 'lei10741']),
        ('a06', 'Aula 6 · Comunicação interprofissional', HUMA + ['who_ipe']),
        ('a07', 'Aula 7 · Comunicação não violenta', HUMA + ['rosenberg']),
        ('a08', 'Aula 8 · Cuidados paliativos', HUMA + ['who_paliativo', 'pncp2024', 'ancp', 'cfm1805', 'cem']),
        ('a09', 'Aula 9 · Más notícias', HUMA + ['spikes']),
    ],
    'port': [
        ('a1', 'Aula 1 · Consulta e comunicação', ['cem', 'calgary']),
        ('a2', 'Aula 2 · Anamnese e relatório', ['cfm2056', 'porto']),
        ('a3', 'Aula 3 · Prontuário médico', ['cfm1638', 'lei13787', 'cem']),
        ('a4', 'Aula 4 · Atestado médico', ['cfm2381', 'lei3268', 'cem']),
        ('a5', 'Aula 5 · Laudo médico', ['cfm2235', 'cem']),
        ('a6', 'Aula 6 · Prescrição médica', ['who_prescr', 'lei5991', 'cem']),
        ('a7', 'Aula 7 · Sumário de alta', ['p701', 'cem']),
        ('a8', 'Aula 8 · Atestado de óbito', ['manual_do', 'cem']),
    ],
    'to': [
        ('a01', 'Aula 1 · Cirurgia segura, centro cirúrgico e assepsia', TO + ['who_cirurgia', 'oms_desafio', 'anvisa_maos']),
        ('a02', 'Aula 2 · Nomenclatura, tempos cirúrgicos e instrumental', TO + ['who_checklist']),
        ('a03', 'Aula 3 · Fios cirúrgicos e agulhas', TO),
        ('a04', 'Aula 4 · Cicatrização, retalhos e anestesia local', TO),
        ('a05', 'Aula 5 · Avaliação e preparo pré-operatório', TO + ['asa', 'preop_sbc']),
        ('a06', 'Aula 6 · Resposta endócrino-metabólica ao trauma', TO),
        ('a07', 'Aula 7 · Vias de acesso: laparotomias e laparoscopia', TO),
        ('a08', 'Aula 8 · Complicações pós-operatórias', TO + ['anvisa_iras2017']),
        ('a09', 'Aula 9 · Cirurgia do esôfago', TO + ['la_esof']),
        ('a10', 'Aula 10 · Cirurgia do estômago', TO),
        ('a11', 'Aula 11 · Cirurgia do fígado', TO + ['couinaud']),
        ('a12', 'Aula 12 · Vesícula e vias biliares', TO + ['tokyo2018', 'sages']),
        ('a13', 'Aula 13 · Cirurgia do pâncreas', TO),
        ('a14', 'Aula 14 · Intestinos: enterectomias, colectomias e ostomias', TO),
        ('a15', 'Aula 15 · Hérnias da parede abdominal', TO + ['herniasurge', 'bristow']),
        ('a16', 'Aula 16 · Cirurgia bariátrica', TO),
        ('a17', 'Aula 17 · Cirurgia endoscópica', TO + ['endo_caso']),
    ],
}

TITULOS = {
    'pato': 'Patologia Médica I', 'farmaco': 'Farmacologia', 'micro': 'Microbiologia',
    'semio': 'Semiologia Médica I', 'lab': 'Propedêutica Laboratorial', 'img': 'Propedêutica de Imagem',
    'prev': 'Medicina Preventiva', 'huma': 'Humanização', 'port': 'Língua Portuguesa II',
    'to': 'Técnicas Operatórias',
}

RE_SLIDE = re.compile(r'\b(slides?|resumo da turma|apresenta[cç][aã]o da aula)\b', re.I)


def chave_ord(ref):
    t = H.unescape(re.sub(r'<[^>]+>', '', ref)).upper()
    t = t.translate(str.maketrans('ÁÀÂÃÉÊÍÓÔÕÚÇ', 'AAAAEEIOOOUC'))
    return t


def imagens_pato(aula):
    """Lista "Referências das imagens" já gravada na aula (aulas/<aula>.html), em ABNT."""
    p = RAIZ / 'Patologia médica' / 'aulas' / f'{aula}.html'
    if not p.exists():
        return []
    t = p.read_text(encoding='utf-8').replace('\\/', '/').replace('\\"', '"')
    m = re.search(r'Referências das imagens.*?<ol class="refs-lista">(.*?)</ol>', t, re.S)
    if not m:
        return []
    out = []
    for li in re.findall(r'<li>(.*?)</li>', m.group(1), re.S):
        li = re.sub(r'\s*<small>.*?</small>', '', li).strip()
        li = li.replace('<i>', '<b>').replace('</i>', '</b>')
        if RE_SLIDE.search(li):
            continue
        # Robbins e Bogliolo já entram pelo catálogo (com a referência completa)
        if li.startswith(('KUMAR, V.', 'BRASILEIRO FILHO, G.', 'Artigos citados')):
            continue
        # livro sem ano na lista da aula: data provável (ABNT), nunca inventada
        if 'Disponível em:' not in li and not re.search(r'\b(1[89]|20)\d\d\b', li):
            li = li.rstrip('.') + ', [20--].'
        # sites sem "Acesso em": completa no padrão ABNT
        if 'Disponível em:' in li and 'Acesso em' not in li:
            li = li.rstrip('.') + f'. Acesso em: {ACESSO}.'
        out.append(li)
    return out


def montar():
    dados = {}
    erros = []
    for k, aulas in AULAS.items():
        lista = []
        for aid, titulo, chaves in aulas:
            refs, vistos = [], set()
            for c in chaves:
                if c not in R:
                    erros.append(f'{k}/{aid}: chave "{c}" não existe em R')
                    continue
                refs.append(R[c])
            if k == 'pato':
                refs += imagens_pato(aid)
            unicos = []
            for r in refs:
                s = chave_ord(r)
                # Robbins já citado no catálogo e na lista das imagens: fica um só
                ident = re.sub(r'[^A-Z0-9]', '', s)[:60]
                if ident in vistos:
                    continue
                vistos.add(ident)
                if RE_SLIDE.search(re.sub(r'<[^>]+>', '', r)):
                    erros.append(f'{k}/{aid}: slide/resumo não é fonte: {r[:80]}')
                    continue
                unicos.append(r)
            unicos.sort(key=chave_ord)
            lista.append({'id': aid, 't': titulo, 'r': unicos})
        dados[k] = {'titulo': TITULOS.get(k, k), 'aulas': lista}
    return dados, erros


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    dados, erros = montar()
    for e in erros:
        print('ERRO:', e)
    if erros:
        sys.exit(1)
    destino = RAIZ / '_tema' / 'referencias.json'
    destino.write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    n = sum(len(a['r']) for d in dados.values() for a in d['aulas'])
    print(f'{destino.relative_to(RAIZ)}: {len(dados)} matérias, '
          f'{sum(len(d["aulas"]) for d in dados.values())} aulas, {n} referências.')
