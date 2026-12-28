"""Kurzbefehle für JARVIS als Datei. Enthält keinen Schlüssel: Den fragt iOS beim Hinzufügen ab."""
import plistlib, uuid, sys, os
U = 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/api/os?a=siri&forceFunctionRegion=eu-central-1'
O = '\ufffc'; nid = lambda: str(uuid.uuid4()).upper()
def text(*T):
    s = ''; A = {}
    for t in T:
        if isinstance(t, str): s += t
        else: A['{%d, 1}' % len(s)] = t; s += O
    return {'Value': {'string': s, **({'attachmentsByRange': A} if A else {})}, 'WFSerializationType': 'WFTextTokenString'}
out = lambda u, n, *agg: {'Type': 'ActionOutput', 'OutputUUID': u, 'OutputName': n, **({'Aggrandizements': list(agg)} if agg else {})}
eig = lambda n: {'Type': 'WFPropertyVariableAggrandizement', 'PropertyName': n}
dat = {'Type': 'WFDateFormatVariableAggrandizement', 'WFDateFormatStyle': 'ISO 8601', 'WFISO8601IncludeTime': True}
anhang = lambda v: {'Value': v, 'WFSerializationType': 'WFTextTokenAttachment'}
A = lambda i, u=None, **p: {'WFWorkflowActionIdentifier': 'is.workflow.actions.' + i, 'WFWorkflowActionParameters': {**({'UUID': u} if u else {}), **p}}
feld = lambda k, v: {'WFItemType': 0, 'WFKey': text(k), 'WFValue': v}
dic = lambda *F: {'Value': {'WFDictionaryFieldValueItems': list(F)}, 'WFSerializationType': 'WFDictionaryFieldValue'}
def senden(u, *F): return A('downloadurl', u, WFURL=U, WFHTTPMethod='POST', ShowHeaders=True, WFHTTPHeaders=dic(feld('Authorization', text('Bearer SCHLUESSEL'))), WFHTTPBodyType='JSON', WFJSONValues=dic(*F))
def datei(n, L, frage, farbe=463140863):
    d = {'WFWorkflowClientVersion': '3036.0.4', 'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900', 'WFWorkflowIcon': {'WFWorkflowIconStartColor': farbe, 'WFWorkflowIconGlyphNumber': 59511}, 'WFWorkflowImportQuestions': frage, 'WFWorkflowTypes': ['Watch', 'NCWidget'], 'WFWorkflowInputContentItemClasses': [], 'WFWorkflowOutputContentItemClasses': [], 'WFWorkflowHasShortcutInputVariables': False, 'WFWorkflowActions': L}
    plistlib.dump(d, open(f'kurz/{n}.roh.shortcut', 'wb'), fmt=plistlib.FMT_BINARY)
S = nid()
frage = lambda i: [{'ActionIndex': i, 'Category': 'Parameter', 'ParameterKey': 'WFTextActionText', 'Text': 'Füge den Schlüssel ein, den JARVIS dir unter Einrichten kopiert hat.', 'DefaultValue': ''}]
def senden2(u, *F): x = senden(u, *F); x['WFWorkflowActionParameters']['WFHTTPHeaders'] = dic(feld('Authorization', text('Bearer ', out(S, 'Text')))); return x
schluessel = A('gettext', S, WFTextActionText='')
q, r, w = nid(), nid(), nid()
datei('Jarvis', [schluessel, A('ask', q, WFAskActionPrompt='Ja, Boss?', WFInputType='Text'), senden2(r, feld('text', text(out(q, 'Bereitgestellte Eingabe')))), A('getvalueforkey', w, WFDictionaryKey='antwort', WFInput=anhang(out(r, 'Inhalte von URL'))), A('speaktext', None, WFText=text(out(w, 'Wörterbuchwert')))], frage(0))
e, t, g, c, rep = nid(), nid(), nid(), nid(), nid(); I = lambda *a: {'Type': 'Variable', 'VariableName': 'Repeat Item', 'Aggrandizements': list(a)}
finden = A('filter.calendarevents', e, WFContentItemFilter={'Value': {'WFActionParameterFilterPrefix': 1, 'WFContentPredicateBoundedDate': False, 'WFActionParameterFilterTemplates': [{'Property': 'Start Date', 'Operator': 1000, 'Removable': False, 'VariableOverrides': {}, 'Values': {'Number': '14', 'Unit': 16}}]}, 'WFSerializationType': 'WFContentPredicateTableTemplate'}, WFContentItemSortProperty='Start Date', WFContentItemSortOrder='Oldest First', WFContentItemLimitEnabled=True, WFContentItemLimitNumber=120)
datei('Jarvis Kalender', [schluessel, finden, A('repeat.each', None, GroupingIdentifier=g, WFControlFlowMode=0, WFInput=anhang(out(e, 'Kalenderereignisse'))), A('gettext', t, WFTextActionText=text(I(eig('Title')), ' ¦ ', I(eig('Start Date'), dat), ' ¦ ', I(eig('End Date'), dat), ' ¦ ', I(eig('Location')))), A('repeat.each', rep, GroupingIdentifier=g, WFControlFlowMode=2), A('text.combine', c, WFTextSeparator='New Lines', text=anhang(out(rep, 'Ergebnisse der Wiederholung'))), senden2(r, feld('art', text('kalender')), feld('text', text(out(c, 'Kombinierter Text')))), A('getvalueforkey', w, WFDictionaryKey='antwort', WFInput=anhang(out(r, 'Inhalte von URL'))), A('showresult', None, Text=text(out(w, 'Wörterbuchwert')))], frage(0), 4282601983)
print(os.listdir('kurz'))
