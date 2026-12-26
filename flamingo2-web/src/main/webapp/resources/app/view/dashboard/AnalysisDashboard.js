Ext.define('Flamingo2.view.dashboard.AnalysisDashboard', {
    extend: 'Flamingo2.panel.Panel',

    title: '분석',
    iconCls: 'fa fa-bar-chart',
    layout: 'fit',

    items: [{
        xtype: 'component',
        autoEl: {
            tag: 'iframe',
            src: 'operations/dashboard/?view=analysis',
            title: 'WrenAI 및 MLflow 분석',
            style: 'width:100%;height:100%;border:0'
        }
    }]
});
