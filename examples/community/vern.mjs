// Bundled installation hook. The workspace snapshot contains no secret values.
export default function contribute({manifest,workspace,event}) {
  return {
    ...manifest,
    generators:{event:{fields:{message:"string",priority:"number"}}},
    guides:{events:event+" for "+workspace.name+". Run vern generate service logs --using event."}
  }
}
