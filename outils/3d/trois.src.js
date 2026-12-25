/* three.js 0.188.0 (licence MIT), réduit aux pièces dont se servent js/salle.js et js/bilan.js. Le moteur les expose sous window.TROIS :
   une seule bibliothèque 3D dans l'app, chargée à la première vue qui en a besoin. */
export { WebGLRenderer, Scene, OrthographicCamera, PerspectiveCamera, Color, Vector2, Vector3, Matrix4, Quaternion, Euler, Group, Mesh, InstancedMesh, Raycaster,
  BufferGeometry, BufferAttribute, InstancedBufferAttribute, BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, CapsuleGeometry, TorusGeometry, LatheGeometry, ExtrudeGeometry, Shape, Box3,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial, PointsMaterial, Points, DirectionalLight, HemisphereLight, SpotLight, PointLight, PMREMGenerator, CanvasTexture,
  PCFSoftShadowMap, ACESFilmicToneMapping, NoToneMapping, SRGBColorSpace, RepeatWrapping, DoubleSide, AdditiveBlending } from "three";
export { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
