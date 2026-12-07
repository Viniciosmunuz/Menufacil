-- A vitrine saiu do site: a lista de restaurantes e a tela de categorias
-- da plataforma. Com elas vai embora a PlatformCategory, que só servia
-- para agrupar restaurantes naquela lista -- as categorias do cardápio de
-- cada restaurante são outra tabela (MenuCategory) e ficam como estão.
DROP TABLE "_PlatformCategoryToRestaurant";
DROP TABLE "PlatformCategory";
