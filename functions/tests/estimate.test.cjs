const { test } = require('node:test');
const assert = require('node:assert/strict');
const { request, response, estimate } = require('../lib/estimate');
const { estimateMeal } = require('../lib');
test('requiere autenticación y rechaza entradas inválidas antes de llamar a OpenAI', async () => {
  await assert.rejects(estimateMeal.run({ data: {text:'pan'} }), {code:'unauthenticated'});
  await assert.rejects(estimateMeal.run({ auth:{uid:'test'}, data:{text:' '} }), {code:'invalid-argument'});
  for (const data of [{text:'a'.repeat(1201)}, {text:'pan',grams:-1}, {text:'',image:'https://example.com'}]) {
    assert.equal(request.safeParse(data).success,false);
  }
  assert.ok(request.safeParse({text:'Dos hampaos de 179 g'}).success);
  assert.equal(response.safeParse({items:[{name:'pan'}]}).success,false);
});

test('contrato de texto e imagen de Responses con transporte de prueba sin red', async context => {
  const parsed = {items:[{
    name:'Pan',brand:'',meal:'breakfast',state:'unspecified',basis:'grams',
    quantity:98,gramsPerServing:null,assumption:'Ejemplo sintético para validar el formato',
    nutrition:{kcal:240,protein:8,carbs:null,fat:null,sugar:null,sodium:null,fiber:null}
  }]};
  let sent;
  context.mock.method(globalThis,'fetch', async (url,init) => {
    sent=JSON.parse(init.body);
    return new Response(JSON.stringify({id:'resp_test',status:'completed',object:'response',output:[
      {type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(parsed),annotations:[]}]}
    ]}),{headers:{'Content-Type':'application/json'}});
  });
  const result=await estimate({text:'Pan',image:'/9j/AA==',grams:98},'local-test');
  assert.deepEqual(parsed,result);
  assert.equal(sent.store,false);
  assert.equal(sent.text.format.strict,true);
  assert.equal(sent.input[0].content[1].type,'input_image');
  assert.equal(JSON.parse(sent.input[0].content[0].text).weightGrams,98);
});
